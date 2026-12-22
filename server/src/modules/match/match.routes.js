import { Router } from "express";

import {
  createMatch,
  getAllMatches,
  getMatchById,
  startInnings,
} from "./match.controller.js";

import { protect, authorizeRoles } from "../../middleware/auth.middleware.js";

const router = Router();

// Public match listing and details
router.get("/", getAllMatches);
router.get("/:id", getMatchById);

// Admin-only match creation
router.post(
  "/",
  protect,
  authorizeRoles("ADMIN"),
  createMatch
);

router.post(
  "/:id/innings/start",
  protect,
  authorizeRoles("ADMIN"),
  startInnings
);

export default router;