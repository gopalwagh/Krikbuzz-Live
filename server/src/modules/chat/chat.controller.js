import {
  asyncHandler,
  ApiResponse,
} from "../../utils/api.utils.js";

import { 
  sendChatMessageService,
  getChatHistoryService, 
} from "./chat.service.js";
import { chatSchema } from "./chat.validation.js";
import { broadcastToMatch } from "../../websocket/websocket.manager.js";

export const sendChatMessage = asyncHandler(async (req, res) => {
  const validation = chatSchema.safeParse(req.body);  

  if (!validation.success) {
    throw new ApiError(400, "Invalid chat message");
  }

  const message = await sendChatMessageService(
    req.params.id,
    req.user.id,
    validation.data.text
  );

  broadcastToMatch(req.params.id, {
    type: "chat",
    data: message,
  });

  return res.status(201).json(
    new ApiResponse(201, message, "Message sent successfully")
  );
});

export const getChatHistory = asyncHandler(async (req, res) => {
  const messages = await getChatHistoryService(req.params.id);

  return res.status(200).json(
    new ApiResponse(200, messages, "Chat history fetched successfully")
  );
});
