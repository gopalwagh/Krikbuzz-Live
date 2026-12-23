import { Router } from "express";
import { protect } from "../../middleware/auth.middleware.js";
import { 
  sendChatMessage,
  getChatHistory,
} from "./chat.controller.js";

const router = Router();

router.get("/:id/chat", getChatHistory);
router.post("/:id/chat", protect, sendChatMessage);

export default router;