
import { z } from "zod";

export const createMatchSchema = z.object({
  teamA: z.string().trim().min(2).max(50),
  teamB: z.string().trim().min(2).max(50),

  teamAShort: z.string().trim().min(2).max(5).toUpperCase(),
  teamBShort: z.string().trim().min(2).max(5).toUpperCase(),

  venue: z.string().trim().min(2).max(100),

  matchType: z.enum(["T20", "ODI", "TEST"]).default("T20"),

  oversLimit: z.number().int().min(1).max(50).default(20),
}).refine(
  (data) => data.teamA.toLowerCase() !== data.teamB.toLowerCase(),
  {
    message: "Both teams must be different",
    path: ["teamB"],
  }
);

// inning validation
export const startInningsSchema = z.object({
  battingTeam: z.string().trim().min(2).max(50),
});