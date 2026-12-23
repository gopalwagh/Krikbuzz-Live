
import {
  asyncHandler,
  ApiResponse,
  ApiError,
} from "../../utils/api.utils.js";

import { predictionSchema } from "./prediction.validation.js";
import { 
  submitPredictionService,
  getLeaderboardService 
} from "./prediction.service.js";

export const submitPrediction = asyncHandler(async (req, res) => {
  const validation = predictionSchema.safeParse(req.body);

  if (!validation.success) {
    throw new ApiError(400, "Invalid prediction bucket");
  }

  const prediction = await submitPredictionService(
    req.params.id,
    req.user.id,
    validation.data.bucket
  );

  return res.status(201).json(
    new ApiResponse(
      201,
      prediction,
      "Prediction submitted successfully"
    )
  );
});

export const getLeaderboard = asyncHandler(async (req, res) => {
  const leaderboard = await getLeaderboardService(req.params.id);

  return res.status(200).json(
    new ApiResponse(200, leaderboard, "Leaderboard fetched successfully")
  );
})