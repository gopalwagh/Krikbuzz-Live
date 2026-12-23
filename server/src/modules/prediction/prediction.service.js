
import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/api.utils.js";

// Open the prediction window for the upcoming over.
export const openPredictionWindowService = async (matchId, inningsId) => {
  return await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT id FROM "Match"
      WHERE id = ${matchId}
      FOR UPDATE
    `;

    const match = await tx.match.findUnique({
      where: { id: matchId },
    });

    const innings = await tx.innings.findUnique({
      where: { id: inningsId },
    });

    if (!match || !innings) {
      throw new ApiError(404, "Match or innings not found");
    }

    if (match.status !== "LIVE" || innings.status !== "LIVE") {
      throw new ApiError(400, "Match or innings is not live");
    }

    if (innings.legalBalls % 6 !== 0) {
      throw new ApiError(400, "Prediction window can only open between overs");
    }

    const overNumber = Math.floor(innings.legalBalls / 6) + 1;

    // Do not reset an already-open window.
    if (
      innings.predictionOverNumber === overNumber &&
      innings.predictionOpenUntil &&
      innings.predictionOpenUntil > new Date()
    ) {
      return {
        overNumber,
        openUntil: innings.predictionOpenUntil,
        alreadyOpen: true,
      };
    }

    const openUntil = new Date(Date.now() + 10_000);

    await tx.innings.update({
      where: { id: inningsId },
      data: {
        predictionOverNumber: overNumber,
        predictionOpenUntil: openUntil,
      },
    });

    return {
      overNumber,
      openUntil,
      alreadyOpen: false,
    };
  });
};

// Submit one prediction per user per over.
export const submitPredictionService = async (
  matchId,
  userId,
  bucket
) => {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM "Match"
        WHERE id = ${matchId}
        FOR UPDATE
      `;

      const match = await tx.match.findUnique({
        where: { id: matchId },
      });

      if (!match || match.status !== "LIVE") {
        throw new ApiError(400, "Match is not live");
      }

      const innings = await tx.innings.findFirst({
        where: {
          matchId,
          inningsNumber: match.currentInnings,
        },
      });

      if (!innings || innings.status !== "LIVE") {
        throw new ApiError(400, "Innings is not live");
      }

      const now = new Date();

      if (
        !innings.predictionOpenUntil ||
        innings.predictionOpenUntil <= now
      ) {
        throw new ApiError(400, "Prediction window is closed");
      }

      const expectedOver = Math.floor(innings.legalBalls / 6) + 1;

      if (
        innings.legalBalls % 6 !== 0 ||
        innings.predictionOverNumber !== expectedOver
      ) {
        throw new ApiError(400, "Prediction is not available for this over");
      }

      return await tx.prediction.create({
        data: {
          userId,
          matchId,
          inningsNumber: innings.inningsNumber,
          overNumber: expectedOver,
          bucket,
        },
      });
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw new ApiError(409, "You have already predicted for this over");
    }

    throw error;
  }
};

// Settle all predictions for a completed over.
// Call this inside the existing scoring transaction.
export const settleOverPredictions = async (
  tx,
  matchId,
  inningsId,
  inningsNumber,
  overNumber
) => {
  const actual = await tx.ball.aggregate({
    where: {
      matchId,
      inningsId,
      overNumber,
    },
    _sum: {
      totalRuns: true,
    },
  });

  const actualRuns = actual._sum.totalRuns || 0;

  const actualBucket =
    actualRuns <= 5
      ? 0
      : actualRuns <= 10
        ? 1
        : 2;

  const predictions = await tx.prediction.findMany({
    where: {
      matchId,
      inningsNumber,
      overNumber,
      settledAt: null,
    },
  });

  const bucketValues = {
    LOW_0_5: 0,
    MID_6_10: 1,
    HIGH_11_PLUS: 2,
  };

  for (const prediction of predictions) {
    const predictedBucket = bucketValues[prediction.bucket];

    const distance = Math.abs(predictedBucket - actualBucket);

    const points =
      distance === 0 ? 10 :
      distance === 1 ? 3 :
      0;

    await tx.prediction.updateMany({
      where: {
        id: prediction.id,
        settledAt: null,
      },
      data: {
        points,
        settledAt: new Date(),
      },
    });
  }

  return {
    actualRuns,
    actualBucket,
    settledCount: predictions.length,
  };
};

export const getLeaderboardService = async (matchId) => {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    throw new ApiError(404, "Match not found");
  }

  const predictions = await prisma.prediction.findMany({
    where: {
      matchId,
      settledAt: { not: null },
    },
    select: {
      userId: true,
      points: true,
      user: {
        select: {
          name: true,
        },
      },
    },
  });

  const leaderboardMap = new Map();

  for (const prediction of predictions) {
    const existing = leaderboardMap.get(prediction.userId);

    if (existing) {
      existing.points += prediction.points;
      existing.predictions += 1;
    } else {
      leaderboardMap.set(prediction.userId, {
        userId: prediction.userId,
        name: prediction.user.name,
        points: prediction.points,
        predictions: 1,
      });
    }
  }

  return [...leaderboardMap.values()]
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    .map((player, index) => ({
      rank: index + 1,
      ...player,
    }));
};