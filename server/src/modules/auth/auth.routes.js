import express from "express";
import { 
  signup,
  login,
  refreshToken,
  logout,
} from "./auth.controller.js";

import { asyncHandler } from "../../utils/api.utils.js";

const router = express.Router();

router.post("/signup", asyncHandler(signup));
router.post("/login", asyncHandler(login));
router.post("/refresh", asyncHandler(refreshToken));
router.post("/logout", asyncHandler(logout));

// router.post(
//   "/:id/simulate",
//   protect,
//   authorizeRoles("ADMIN"),
//   asyncHandler(startSimulation)
// );
export default router;