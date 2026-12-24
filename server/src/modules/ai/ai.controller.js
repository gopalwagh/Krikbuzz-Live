import { asyncHandler, ApiResponse, ApiError } from "../../utils/api.utils.js";
import { 
  getCommentariesService 
} from "./commentary.service.js";
import { getAskMatchData } from "./askMatch.service.js";
import { askMatchSchema } from "./ai.validation.js";
import { generateAskMatchAnswer } from "./askMatch.utils.js";

export const getCommentaries = asyncHandler(async (req, res) => {
  const commentaries = await getCommentariesService(req.params.id);

  return res.status(200).json(
    new ApiResponse(
      200,
      commentaries,
      "Commentaries fetched successfully"
    )
  );
});


export const askMatch = asyncHandler(async (req, res) => {
  const validation = askMatchSchema.safeParse(req.body);

  if (!validation.success) {
    throw new ApiError(400, "Invalid question");
  }

  const result = await getAskMatchData(
    req.params.id,
    validation.data.question
  );

  if (!result.supported) {
    return res.status(200).json(
      new ApiResponse(
        200,
        { answer: result.answer },
        "Question processed"
      )
    );
  }

  if (!result.data) {
    return res.status(200).json(
      new ApiResponse(
        200,
        { answer: "No match data is available to answer this question." },
        "Question processed"
      )
    );
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        answer: generateAskMatchAnswer(result),
        intent: result.intent,
        data: result.data,
      },
      "Answer generated successfully"
    )
  );
});
