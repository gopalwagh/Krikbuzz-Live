import prisma from "../config/prisma.js";
import { ApiError } from "../utils/api.utils.js";

import { createBallService } from "../modules/scoring/scoring.service.js";
import { startInningsService } from "../modules/match/match.service.js";
import { openPredictionWindowService } from "../modules/prediction/prediction.service.js";
import { generateCommentary } from "../modules/ai/commentary.service.js";

import { generateDelivery } from "./simulator.generator.js";
import { broadcastToMatch } from "../websocket/websocket.manager.js";

const activeSimulations = new Map();

const wait = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const runSimulation = async (matchId) => {
  while (activeSimulations.has(matchId)) {
    try {
      let match = await prisma.match.findUnique({
        where: { id: matchId },
        include: {
          innings: {
            orderBy: { inningsNumber: "desc" },
            take: 1,
          },
        },
      });

      if (!match || match.status === "COMPLETED" || match.status === "ABANDONED") {
        break;
      }

      // Start first innings automatically
      if (match.status === "SCHEDULED") {
        await startInningsService(matchId, match.teamA);
        continue;
      }

      let innings = match.innings[0];

      // Start second innings automatically
      if (match.currentInnings === 2 && (!innings || innings.inningsNumber !== 2)) {
        const firstInnings = await prisma.innings.findUnique({
          where: {
            matchId_inningsNumber: {
              matchId,
              inningsNumber: 1,
            },
          },
        });

        if (!firstInnings) {
          throw new ApiError(400, "First innings not found");
        }

        await startInningsService(matchId, firstInnings.bowlingTeam);
        continue;
      }

      if (!innings || innings.status !== "LIVE") {
        await wait(500);
        continue;
      }

      const delivery = generateDelivery();

      const result = await createBallService(matchId, delivery);

      // Broadcast only after database transaction succeeds
      broadcastToMatch(matchId, {
        type: "ball",
        seq: result.ball.seq,
        data: result.ball,
      });

      generateCommentary(result.ball.id)
        .then((commentary) => {
          if (!commentary) return;

          broadcastToMatch(matchId, {
            type: "commentary",
            data: commentary,
          });
        })
        .catch((error) => {
          console.error("Commentary background task failed:", error);
        });

      if (result.matchCompleted) {
        break;
      }

      // Open prediction window after a completed over
      if (result.overCompleted && !result.inningsCompleted) {
        await openPredictionWindowService(
          matchId,
          result.innings.id
        );

        // Give fans 10 seconds to predict the next over
        await wait(10000);
      } else {
        await wait(3000);
      }
    } catch (error) {
      console.error(`Simulation error for ${matchId}:`, error);
      break;
    }
  }

  activeSimulations.delete(matchId);
};

export const startSimulation = async (matchId) => {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
  });

  if (!match) {
    throw new ApiError(404, "Match not found");
  }

  if (match.status === "COMPLETED" || match.status === "ABANDONED") {
    throw new ApiError(400, "Cannot simulate a completed or abandoned match");
  }

  if (activeSimulations.has(matchId)) {
    throw new ApiError(409, "Simulation is already running");
  }

  activeSimulations.set(matchId, true);

  // Run in background; don't wait for the full match
  runSimulation(matchId);

  return {
    matchId,
    status: "SIMULATION_STARTED",
  };
};

export const stopSimulation = (matchId) => {
  if (!activeSimulations.has(matchId)) {
    throw new ApiError(400, "Simulation is not running");
  }

  activeSimulations.delete(matchId);

  return {
    matchId,
    status: "SIMULATION_STOPPED",
  };
};