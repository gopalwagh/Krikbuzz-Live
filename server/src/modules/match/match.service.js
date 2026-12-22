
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
    const match = await tx.match.findUnique({
      where: { id: matchId },
      include: {
        innings: {
          orderBy: { inningsNumber: "asc" },
        },
      },
    });

    if (!match) {
      throw new ApiError(404, "Match not found");
    }

    if (
      match.status === "COMPLETED" ||
      match.status === "ABANDONED"
    ) {
      throw new ApiError(400, "Cannot start innings for this match");
    }

    const teamA = match.teamA.toLowerCase();
    const teamB = match.teamB.toLowerCase();
    const selectedTeam = battingTeam.toLowerCase();

    if (selectedTeam !== teamA && selectedTeam !== teamB) {
      throw new ApiError(400, "Invalid batting team");
    }

    const inningsNumber = match.currentInnings;

    const existingInnings = match.innings.find(
      (innings) => innings.inningsNumber === inningsNumber
    );

    if (existingInnings) {
      throw new ApiError(409, "This innings has already been started");
    }

    // Second innings can start only after first innings is completed.
    if (inningsNumber === 2) {
      const firstInnings = match.innings.find(
        (innings) => innings.inningsNumber === 1
      );

      if (!firstInnings || firstInnings.status !== "COMPLETED") {
        throw new ApiError(400, "First innings is not completed yet");
      }
    }

    if (inningsNumber > 2) {
      throw new ApiError(400, "Invalid innings number");
    }

    const bowlingTeam =
      selectedTeam === teamA ? match.teamB : match.teamA;

    const innings = await tx.innings.create({
      data: {
        matchId,
        inningsNumber,
        battingTeam:
          selectedTeam === teamA ? match.teamA : match.teamB,
        bowlingTeam,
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