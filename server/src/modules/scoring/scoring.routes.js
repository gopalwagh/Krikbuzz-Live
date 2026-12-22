
import { Router } from "express";

import { getBalls } from "./scoring.controller.js";
import {
  protect,
  authorizeRoles,
} from "../../middleware/auth.middleware.js";

const router = Router();

router.get("/:id/balls", getBalls);

export default router;
