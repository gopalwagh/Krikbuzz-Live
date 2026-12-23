import { z } from "zod";

export const predictionSchema = z.object({
  bucket: z.enum([
    "LOW_0_5",
    "MID_6_10",
    "HIGH_11_PLUS",
  ]),
});