
import { Router } from "express";

import { protect } from "../../middleware/auth.middleware.js";
import { 
  submitPrediction,
  getLeaderboard,
} from "./prediction.controller.js";

const router = Router();

router.get("/:id/leaderboard", getLeaderboard);
router.post(
  "/:id/predictions",
  protect,
  submitPrediction
);

export default router;
