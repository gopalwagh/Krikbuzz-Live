import { Router } from "express";
import { getCommentaries, askMatch } from "./ai.controller.js";

const router = Router();

router.get("/:id/commentaries", getCommentaries);

router.post("/:id/ask", askMatch);

export default router;