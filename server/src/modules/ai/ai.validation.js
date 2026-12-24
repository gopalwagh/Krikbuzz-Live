import { z } from "zod";

export const askMatchSchema = z.object({
  question: z.string().trim().min(3).max(300),
});