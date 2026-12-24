import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/api.utils.js";
import { detectQuestionIntent } from "./askMatch.utils.js";

export const getAskMatchData = async (matchId, question) => {
  const intent = detectQuestionIntent(question);

  if (!intent) {
    return {
      supported: false,
      answer: "I can only answer questions about the available match data.",
    };
  }

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      innings: {
        where: {
          inningsNumber: { equals: undefined },
        },
      },
    },
  });

  if (!match) {
    throw new ApiError(404, "Match not found");
  }

  const innings = await prisma.innings.findFirst({
    where: {
      matchId,
      inningsNumber: match.currentInnings,
    },
  });

  if (!innings) {
    return {
      supported: true,
      intent,
      data: null,
      answer: "No innings data is available yet.",
    };
  }

  const balls = await prisma.ball.findMany({
    where: {
      inningsId: innings.id,
    },
    orderBy: {
      seq: "asc",
    },
    select: {
      batter: true,
      bowler: true,
      batterRuns: true,
      totalRuns: true,
      extras: true,
      extraType: true,
      isWicket: true,
      wicketType: true,
      overNumber: true,
      ballInOver: true,
    },
  });

  switch (intent) {
    case "CURRENT_SCORE":
      return {
        supported: true,
        intent,
        data: {
          team: innings.battingTeam,
          runs: innings.totalRuns,
          wickets: innings.wickets,
          overs: `${Math.floor(innings.legalBalls / 6)}.${innings.legalBalls % 6}`,
          runRate: innings.legalBalls
            ? Number(
                (innings.totalRuns / (innings.legalBalls / 6)).toFixed(2)
              )
            : 0,
        },
      };

    case "RUN_RATE":
      return {
        supported: true,
        intent,
        data: {
          runRate: innings.legalBalls
            ? Number(
                (innings.totalRuns / (innings.legalBalls / 6)).toFixed(2)
              )
            : 0,
        },
      };

    case "WICKET_COUNT":
      return {
        supported: true,
        intent,
        data: {
          wickets: innings.wickets,
        },
      };

    case "CURRENT_BATTERS":
      return {
        supported: true,
        intent,
        data: {
          striker: innings.striker,
          nonStriker: innings.nonStriker,
        },
      };

    case "TOP_SCORER": {
      const scores = {};

      for (const ball of balls) {
        scores[ball.batter] =
          (scores[ball.batter] || 0) + ball.batterRuns;
      }

      const topScorer = Object.entries(scores)
        .sort((a, b) => b[1] - a[1])[0];

      return {
        supported: true,
        intent,
        data: topScorer
          ? { player: topScorer[0], runs: topScorer[1] }
          : null,
      };
    }

    case "TOP_BOWLER": {
      const bowlingStats = {};

      for (const ball of balls) {
        const name = ball.bowler;

        if (!bowlingStats[name]) {
          bowlingStats[name] = { wickets: 0, runsConceded: 0 };
        }

        const bowlerRuns =
          ball.totalRuns -
          (ball.extraType === "BYE" || ball.extraType === "LEG_BYE"
            ? ball.extras
            : 0);

        bowlingStats[name].runsConceded += bowlerRuns;

        if (
          ball.isWicket &&
          ball.wicketType !== "RUN_OUT"
        ) {
          bowlingStats[name].wickets++;
        }
      }

      const topBowler = Object.entries(bowlingStats)
        .sort(
          (a, b) =>
            b[1].wickets - a[1].wickets ||
            a[1].runsConceded - b[1].runsConceded
        )[0];

      return {
        supported: true,
        intent,
        data: topBowler
          ? {
              player: topBowler[0],
              ...topBowler[1],
            }
          : null,
      };
    }

    case "LAST_OVER": {
      if (!balls.length) {
        return {
          supported: true,
          intent,
          data: null,
        };
      }

      const latestOver = Math.max(...balls.map((ball) => ball.overNumber));

      const lastOverBalls = balls.filter(
        (ball) => ball.overNumber === latestOver
      );

      return {
        supported: true,
        intent,
        data: {
          over: latestOver,
          runs: lastOverBalls.reduce(
            (total, ball) => total + ball.totalRuns,
            0
          ),
          wickets: lastOverBalls.filter((ball) => ball.isWicket).length,
        },
      };
    }

    default:
      return {
        supported: false,
        answer: "I can only answer questions about the available match data.",
      };
  }
};