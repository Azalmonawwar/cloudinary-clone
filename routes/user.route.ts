// routes/auth.ts
import { Router } from "express";
import {
  registerUser,
  loginUser,
  logoutUser,
  getMe,
} from "../controllers/user.controller.ts";
import {
  requireAuth,
  requireAuthLight,
} from "../middleware/user.middleware.ts";

const router = Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/logout", requireAuthLight, logoutUser);
router.get("/me", requireAuth, getMe);

export default router;
