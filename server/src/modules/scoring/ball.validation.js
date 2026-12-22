import { z } from "zod";

export const createBallSchema = z.object({
  runs: z.number().int().min(0).max(6).default(0),

  extras: z.number().int().min(0).max(10).default(0),

  extraType: z
    .enum(["NONE", "WIDE", "NO_BALL", "BYE", "LEG_BYE"])
    .default("NONE"),

  isWicket: z.boolean().default(false),

  wicketType: z
    .enum([
      "BOWLED",
      "CAUGHT",
      "LBW",
      "RUN_OUT",
      "STUMPED",
      "HIT_WICKET",
      "OTHER",
    ])
    .nullable()
    .default(null),
}).superRefine((data, ctx) => {
  if (data.extraType === "NONE" && data.extras !== 0) {
    ctx.addIssue({
      code: "custom",
      message: "Extras must be 0 when extraType is NONE",
      path: ["extras"],
    });
  }

  if (
    ["WIDE", "NO_BALL", "BYE", "LEG_BYE"].includes(data.extraType) &&
    data.extras < 1
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Extras must be at least 1",
      path: ["extras"],
    });
  }

  if (data.extraType === "WIDE" && data.runs !== 0) {
    ctx.addIssue({
      code: "custom",
      message: "Batter runs cannot be added on a wide",
      path: ["runs"],
    });
  }

  if (
    ["BYE", "LEG_BYE"].includes(data.extraType) &&
    data.runs !== 0
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Batter runs cannot be added on byes or leg-byes",
      path: ["runs"],
    });
  }

  if (data.isWicket && !data.wicketType) {
    ctx.addIssue({
      code: "custom",
      message: "Wicket type is required",
      path: ["wicketType"],
    });
  }

  if (!data.isWicket && data.wicketType) {
    ctx.addIssue({
      code: "custom",
      message: "Wicket type must be null when there is no wicket",
      path: ["wicketType"],
    });
  }

  if (
    data.extraType === "WIDE" &&
    data.isWicket &&
    data.wicketType !== "RUN_OUT"
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Only run out is allowed on a wide",
      path: ["wicketType"],
    });
  }

  if (
    data.extraType === "NO_BALL" &&
    data.isWicket &&
    data.wicketType !== "RUN_OUT"
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Only run out is allowed on a no-ball",
      path: ["wicketType"],
    });
  }
});

export const getBallsQuerySchema = z.object({
  since: z.coerce.number().int().min(0).default(0),
});