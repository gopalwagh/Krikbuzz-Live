import { getSquad } from "../../simulator/squads.js";
import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/api.utils.js";

// Create match
export const createMatchService = async (data, adminId) => {
  const match = await prisma.match.create({
    data: {
      ...data,
      createdById: adminId,
    },
  });

  return match;
};

// Get all matches
export const getAllMatchesService = async () => {
  const matches = await prisma.match.findMany({
    orderBy: {
      createdAt: "desc",
    },
    include: {
      innings: {
        orderBy: {
          inningsNumber: "asc",
        },
        select: {
          inningsNumber: true,
          battingTeam: true,
          bowlingTeam: true,
          totalRuns: true,
          wickets: true,
          legalBalls: true,
          status: true,
        },
      },
    },
  });

  return matches;
};

// Get match by ID
export const getMatchByIdService = async (matchId) => {
  const match = await prisma.match.findUnique({
    where: {
      id: matchId,
    },
    include: {
      innings: {
        orderBy: {
          inningsNumber: "asc",
        },
      },
    },
  });

  if (!match) {
    throw new ApiError(404, "Match not found");
  }

  return match;
};


export const startInningsService = async (matchId, battingTeam) => {
  return await prisma.$transaction(async (tx) => {
    // Lock match to prevent simultaneous innings initialization.
    const lockedMatch = await tx.$queryRaw`
      SELECT id
      FROM "Match"
      WHERE id = ${matchId}
      FOR UPDATE
    `;

    if (lockedMatch.length === 0) {
      throw new ApiError(404, "Match not found");
    }

    const match = await tx.match.findUnique({
      where: { id: matchId },
    });

    if (["COMPLETED", "ABANDONED"].includes(match.status)) {
      throw new ApiError(400, "Cannot start innings for this match");
    }

    const teamA = match.teamA.toLowerCase();
    const teamB = match.teamB.toLowerCase();
    const selectedTeam = battingTeam.trim().toLowerCase();

    if (selectedTeam !== teamA && selectedTeam !== teamB) {
      throw new ApiError(400, "Invalid batting team");
    }

    // Resolve both predefined squads.
    const battingSquad = getSquad(battingTeam);
    const bowlingTeam =
      selectedTeam === teamA ? match.teamB : match.teamA;

    const bowlingSquad = getSquad(bowlingTeam);

    if (!battingSquad || !bowlingSquad) {
      throw new ApiError(
        400,
        "Predefined squads are not available for these teams"
      );
    }

    const inningsNumber = match.currentInnings;

    if (![1, 2].includes(inningsNumber)) {
      throw new ApiError(400, "Invalid innings number");
    }

    const existingInnings = await tx.innings.findUnique({
      where: {
        matchId_inningsNumber: {
          matchId,
          inningsNumber,
        },
      },
    });

    if (existingInnings) {
      throw new ApiError(409, "This innings has already been started");
    }

    // Second innings requires a completed first innings.
    if (inningsNumber === 2) {
      const firstInnings = await tx.innings.findUnique({
        where: {
          matchId_inningsNumber: {
            matchId,
            inningsNumber: 1,
          },
        },
      });

      if (!firstInnings || firstInnings.status !== "COMPLETED") {
        throw new ApiError(400, "First innings is not completed yet");
      }

      if (selectedTeam === firstInnings.battingTeam.toLowerCase()) {
        throw new ApiError(
          400,
          "The first innings batting team cannot bat again"
        );
      }
    }

    const innings = await tx.innings.create({
      data: {
        matchId,
        inningsNumber,

        battingTeam:
          selectedTeam === teamA ? match.teamA : match.teamB,

        bowlingTeam,

        striker: battingSquad.battingOrder[0],
        nonStriker: battingSquad.battingOrder[1],
        currentBowler: bowlingSquad.bowlers[0],

        nextBatterIndex: 2,
        bowlerOvers: {},

        status: "LIVE",
      },
    });

    await tx.match.update({
      where: { id: matchId },
      data: {
        status: "LIVE",
        startedAt: match.startedAt || new Date(),
      },
    });

    return innings;
  });
};
