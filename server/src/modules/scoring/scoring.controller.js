import {
  asyncHandler,
  ApiResponse,
  ApiError,
} from "../../utils/api.utils.js";

import {
  getBallsService,
} from "./scoring.service.js";

export const getBalls = asyncHandler(async (req, res) => {
  const since = Number(req.query.since ?? 0);

  if (!Number.isInteger(since) || since < 0) {
    throw new ApiError(400, "Invalid sequence number");
  }

  const balls = await getBallsService(req.params.id, since);

  return res.status(200).json(
    new ApiResponse(200, { balls }, "Balls fetched successfully")
  );
});