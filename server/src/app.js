import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";

import { ApiError, ApiResponse, asyncHandler } from "./utils/api.utils.js";
import errorMiddleware from "./middleware/error.middleware.js";

import authRoutes from "./modules/auth/auth.routes.js";
import matchRoutes from "./modules/match/match.routes.js";
import scoringRoutes  from "./modules/scoring/scoring.routes.js";
import predictionRoutes from "./modules/prediction/prediction.routes.js";
import chatRoutes from "./modules/chat/chat.routes.js";
import aiRoutes from "./modules/ai/ai.routes.js";

const app = express();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  message: {
    success: false,
    message: "Too many requests, try again later",
  },
});

app.use(helmet());

app.use(cors({
  origin: process.env.FRONTEND_URL,
  credentials: true,
}));

app.use(limiter);
app.use(morgan("dev"));
app.use(express.json());
app.use(cookieParser());

// health check 
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success:true,
    status : "ok",
  });
});

// Temporary error test route - remove after testing
app.get(
  "/api/error-test",
  asyncHandler(async (req, res) => {
    throw new ApiError(404, "Test error");
  })
);

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", scoringRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", aiRoutes);

app.use(errorMiddleware);

export default app;