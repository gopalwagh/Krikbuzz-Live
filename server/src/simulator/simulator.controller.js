import {
  asyncHandler,
  ApiResponse,
} from "../utils/api.utils.js";

import {
  startSimulation,
  stopSimulation,
} from "./simulator.manager.js";

export const simulateMatch = asyncHandler(async (req, res) => {
  const result = await startSimulation(req.params.id);

  return res.status(200).json(
    new ApiResponse(200, result, "Simulation started successfully")
  );
});

export const stopMatchSimulation = asyncHandler(async (req, res) => {
  const result = stopSimulation(req.params.id);

  return res.status(200).json(
    new ApiResponse(200, result, "Simulation stopped successfully")
  );
});