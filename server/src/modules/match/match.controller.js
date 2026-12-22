import {
  createMatchService,
  getAllMatchesService,
  getMatchByIdService,
  startInningsService,
} from "./match.service.js";

import { 
  createMatchSchema,startInningsSchema, 
} from "./match.validation.js";
import {
  ApiError,
  ApiResponse,
  asyncHandler,
} from "../../utils/api.utils.js";

// Create match (ADMIN only - authorization route par hoga)
export const createMatch = asyncHandler(async (req, res) => {
  const validation = createMatchSchema.safeParse(req.body);

  if (!validation.success) {
    throw new ApiError(
      400,
      validation.error.issues[0].message
    );
  }

  const match = await createMatchService(
    validation.data,
    req.user.id
  );

  return res
    .status(201)
    .json(
      new ApiResponse(201, match, "Match created successfully")
    );
});

// Get all matches
export const getAllMatches = asyncHandler(async (req, res) => {
  const matches = await getAllMatchesService();

  return res
    .status(200)
    .json(
      new ApiResponse(200, matches, "Matches fetched successfully")
    );
});

// Get match by ID
export const getMatchById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const match = await getMatchByIdService(id);

  return res
    .status(200)
    .json(
      new ApiResponse(200, match, "Match fetched successfully")
    );
});



export const startInnings = asyncHandler(async (req, res) => {
  const validation = startInningsSchema.safeParse(req.body);

  if (!validation.success) {
    throw new ApiError(
      400,
      validation.error.issues[0].message
    );
  }

  const innings = await startInningsService(
    req.params.id,
    validation.data.battingTeam
  );

  return res.status(201).json(
    new ApiResponse(
      201,
      innings,
      "Innings started successfully"
    )
  );
});
