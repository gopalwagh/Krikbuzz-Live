
import prisma from "../../config/prisma.js";
import { startSimulation } from "../../simulator/simulator.manager.js";

let supervisorRunning = false;

export const demoSupervisorController = async (req, res) => {
  if (supervisorRunning) {
    return res.status(200).json({
      success: true,
      message: "Supervisor is already running",
    });
  }

  supervisorRunning = true;

  try {
    // Check existing LIVE demo match
    const liveMatch = await prisma.match.findFirst({
      where: {
        isDemo: true,
        status: "LIVE",
      },
      orderBy: { createdAt: "asc" },
    });

    if (liveMatch) {
      try {
        await startSimulation(liveMatch.id);

        return res.status(200).json({
          success: true,
          message: "Existing demo simulation started",
          matchId: liveMatch.id,
        });
      } catch (error) {
        if (error.statusCode === 409) {
          return res.status(200).json({
            success: true,
            message: "Demo simulation is already running",
            matchId: liveMatch.id,
          });
        }
        throw error;
      }
    }

    // Find next scheduled demo match
    const nextMatch = await prisma.match.findFirst({
      where: {
        isDemo: true,
        status: "SCHEDULED",
      },
      orderBy: { createdAt: "asc" },
    });

    if (!nextMatch) {
      return res.status(200).json({
        success: true,
        message: "No scheduled demo matches available",
      });
    }

    await startSimulation(nextMatch.id);

    return res.status(200).json({
      success: true,
      message: "Next demo simulation started",
      matchId: nextMatch.id,
    });

  } catch (error) {
    console.error("Demo Supervisor Error:", error);

    return res.status(500).json({
      success: false,
      message: "Demo supervisor failed",
    });
  } finally {
    supervisorRunning = false;
  }
};
