
import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/api.utils.js";;
import { getSquad } from "../../simulator/squads.js";
import { settleOverPredictions} from "../prediction/prediction.service.js";

export const createBallService = async (matchId, data) => {
  return await prisma.$transaction(async (tx) => {
    // Lock match to prevent concurrent sequence/scoring updates
    const lockedMatch = await tx.$queryRaw`
      SELECT id FROM "Match"
      WHERE id = ${matchId}
      FOR UPDATE
    `;

    if (!lockedMatch.length) {
      throw new ApiError(404, "Match not found");
    }

    const match = await tx.match.findUnique({
      where: { id: matchId },
    });

    const innings = await tx.innings.findFirst({
      where: {
        matchId,
        inningsNumber: match.currentInnings,
      },
    });

    if (!innings) {
      throw new ApiError(404, "Innings not found");
    }

    if (match.status !== "LIVE" || innings.status !== "LIVE") {
      throw new ApiError(400, "Match or innings is not live");
    }

    if (innings.wickets >= 10) {
      throw new ApiError(400, "All wickets have fallen");
    }

    if (innings.legalBalls >= match.oversLimit * 6) {
      throw new ApiError(400, "Overs limit reached");
    }

    const battingSquad = getSquad(innings.battingTeam);
    const bowlingSquad = getSquad(innings.bowlingTeam);

    if (!battingSquad || !bowlingSquad) {
      throw new ApiError(400, "Squad not found");
    }

    const striker = innings.striker;
    const nonStriker = innings.nonStriker;
    const bowler = innings.currentBowler;

    if (!striker || !nonStriker || !bowler) {
      throw new ApiError(400, "Player information is missing");
    }

    // Validate delivery combinations
    if (
      data.extraType === "WIDE" &&
      data.isWicket &&
      data.wicketType !== "RUN_OUT"
    ) {
      throw new ApiError(400, "Only run out is allowed on a wide");
    }

    if (
      data.extraType === "NO_BALL" &&
      data.isWicket &&
      data.wicketType !== "RUN_OUT"
    ) {
      throw new ApiError(400, "Only run out is allowed on a no-ball");
    }

    // Calculate delivery runs
    const batterRuns = data.runs;
    const extras = data.extras;
    const totalRuns = batterRuns + extras;

    const isLegal = !["WIDE", "NO_BALL"].includes(data.extraType);

    const overNumber = Math.floor(innings.legalBalls / 6) + 1;
    const ballInOver = (innings.legalBalls % 6) + 1;

    // Generate match-wide sequence number
    const lastBall = await tx.ball.findFirst({
      where: { matchId },
      orderBy: { seq: "desc" },
      select: { seq: true },
    });

    const seq = (lastBall?.seq || 0) + 1;

    // Wicket dismissal: simulator currently dismisses striker
    const dismissedBatter = data.isWicket ? striker : null;

    const ball = await tx.ball.create({
      data: {
        matchId,
        inningsId: innings.id,
        seq,
        overNumber,
        ballInOver,

        batter: striker,
        bowler,

        runs: batterRuns,
        batterRuns,
        extras,
        extraType: data.extraType,

        totalRuns,
        isLegal,

        isWicket: data.isWicket,
        wicketType: data.isWicket ? data.wicketType : null,
        dismissedBatter,
      },
    });

    // Update innings totals
    const updatedLegalBalls =
      innings.legalBalls + (isLegal ? 1 : 0);

    const updatedWickets =
      innings.wickets + (data.isWicket ? 1 : 0);

    const updatedRuns = innings.totalRuns + totalRuns;

    const overCompleted =
      isLegal && updatedLegalBalls % 6 === 0;

    // Strike rotation
    let nextStriker = striker;
    let nextNonStriker = nonStriker;

    // Runs that cause batters to change ends.
    // No-ball penalty itself does not rotate strike.
    let rotationRuns = 0;

    if (data.extraType === "WIDE") {
      rotationRuns = extras;
    } else if (data.extraType === "NO_BALL") {
      rotationRuns = batterRuns + Math.max(0, extras - 1);
    } else if (
      data.extraType === "BYE" ||
      data.extraType === "LEG_BYE"
    ) {
      rotationRuns = extras;
    } else {
      rotationRuns = batterRuns;
    }

    if (rotationRuns % 2 === 1) {
      [nextStriker, nextNonStriker] = [
        nextNonStriker,
        nextStriker,
      ];
    }

    // Replace dismissed batter with next player
    let nextBatterIndex = innings.nextBatterIndex;

    if (data.isWicket && updatedWickets < 10) {
      if (nextBatterIndex >= battingSquad.battingOrder.length) {
        throw new ApiError(400, "No batter available in batting order");
      }

      nextStriker = battingSquad.battingOrder[nextBatterIndex];
      nextBatterIndex += 1;
    }

    // At the end of an over, batters change ends
    if (overCompleted) {
      [nextStriker, nextNonStriker] = [
        nextNonStriker,
        nextStriker,
      ];
    }

    // Bowling figures
    const bowlerOvers = {
      ...innings.bowlerOvers,
    };

    let nextBowler = bowler;
    let lastOverBowler = innings.lastOverBowler;

    if (overCompleted) {
      bowlerOvers[bowler] = (bowlerOvers[bowler] || 0) + 1;
      lastOverBowler = bowler;
    }

    const inningsCompleted =
      updatedWickets >= 10 ||
      updatedLegalBalls >= match.oversLimit * 6;

    // Select next bowler automatically
    if (overCompleted && !inningsCompleted) {
      const availableBowlers = bowlingSquad.bowlers.filter(
        (player) =>
          player !== bowler 
      );
      nextBowler =
      availableBowlers.length > 0
      ? availableBowlers[0]
      : bowler;

      if (!availableBowlers.length) {
        throw new ApiError(400, "No eligible bowler available");
      }

      nextBowler = availableBowlers[0];
    }

    // Update innings
    const updatedInnings = await tx.innings.update({
      where: { id: innings.id },
      data: {
        totalRuns: updatedRuns,
        wickets: updatedWickets,
        legalBalls: updatedLegalBalls,

        striker: nextStriker,
        nonStriker: nextNonStriker,

        currentBowler: nextBowler,
        nextBatterIndex,
        bowlerOvers,
        lastOverBowler,

        status: inningsCompleted ? "COMPLETED" : "LIVE",
      },
    });

    // Settle predictions after over completion
    let predictionSettlement = null;

    if (overCompleted) {
      predictionSettlement = await settleOverPredictions(
        tx,
        matchId,
        innings.id,
        innings.inningsNumber,
        overNumber
      );
    }

    // Check second innings target
    let matchCompleted = false;

    if (match.currentInnings === 2) {
      const firstInnings = await tx.innings.findFirst({
        where: {
          matchId,
          inningsNumber: 1,
        },
      });

      if (!firstInnings) {
        throw new ApiError(400, "First innings not found");
      }

      const targetReached = updatedRuns > firstInnings.totalRuns;

      if (targetReached || inningsCompleted) {
        matchCompleted = true;

        let winner = null;
        let resultText = "Match tied";

        if (updatedRuns > firstInnings.totalRuns) {
          winner = innings.battingTeam;
          resultText = `${winner} won the match`;
        } else if (updatedRuns < firstInnings.totalRuns) {
          winner = innings.bowlingTeam;
          resultText = `${winner} won the match`;
        }

        await tx.match.update({
          where: { id: matchId },
          data: {
            status: "COMPLETED",
            winner,
            resultText,
            endedAt: new Date(),
          },
        });

        if (!inningsCompleted) {
          await tx.innings.update({
            where: { id: innings.id },
            data: { status: "COMPLETED" },
          });
        }
      }
    } else if (inningsCompleted) {
      // First innings completed; second innings will be started
      // automatically by the simulator manager.
      await tx.match.update({
        where: { id: matchId },
        data: {
          currentInnings: 2,
        },
      });
    }

    return {
      ball,
      innings: updatedInnings,
      inningsCompleted,
      predictionSettlement,
      overCompleted,
      matchCompleted,
    };
  },{
    maxWait: 10000,
    timeout: 15000,
  });
};

export const getBallsService = async (matchId, since) => {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    throw new ApiError(404, "Match not found");
  }

  const balls = await prisma.ball.findMany({
    where: {
      matchId,
      seq: {
        gt: since,
      },
    },
    orderBy: {
      seq: "asc",
    },
  });

  return balls;
};
