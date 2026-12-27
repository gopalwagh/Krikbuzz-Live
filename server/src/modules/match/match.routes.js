import { Router } from "express";

import {
  createMatch,
  getAllMatches,
  getMatchById,
} from "./match.controller.js";

import {
  simulateMatch,
  stopMatchSimulation,
} from "../../simulator/simulator.controller.js";

import { protect, authorizeRoles } from "../../middleware/auth.middleware.js";
import { demoSupervisorController } from "./demoSupervisor.controller.js";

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
  "/:id/simulate",
  protect,
  authorizeRoles("ADMIN"),
  simulateMatch
);

router.post(
  "/:id/simulate/stop",
  protect,
  authorizeRoles("ADMIN"),
  stopMatchSimulation
);

router.get("/internal/demo-supervisor", demoSupervisorController);

export default router;