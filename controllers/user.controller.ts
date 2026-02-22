// controllers/auth.ts
import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import User from "../db/models/user.model.ts";
import { signToken, setTokenCookie, clearTokenCookie } from "../config/jwt.ts";

// ── Register ──────────────────────────────────────────────────────────────────
export const registerUser = async (req: Request, res: Response) => {
  try {
    const { email, password, displayName } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, error: "Email and password are required." });
    }
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 8 characters.",
      });
    }

    const [existing, hashpassword] = await Promise.all([
      User.findOne({ email: email.toLowerCase() }).select("_id").lean(),
      bcrypt.hash(password, 10),
    ]);

    if (existing) {
      return res.status(409).json({
        success: false,
        error: "An account with that email already exists.",
      });
    }

    const user = await User.create({
      email,
      password: hashpassword,
      displayName,
    });

    const token = signToken({
      id: user._id.toString(),
      email: user.email,
      tokenVersion: user.tokenVersion,
    });

    setTokenCookie(res, token);

    return res.status(201).json({
      success: true,
      user: { id: user._id, email: user.email, displayName: user.displayName },
    });
  } catch (err) {
    console.error("[auth/register]", err);
    res.status(500).json({ success: false, error: "Registration failed." });
  }
};

// ── Login ─────────────────────────────────────────────────────────────────────
export const loginUser = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, error: "Email and password are required." });
    }

    const user = await User.findOne({ email: email.toLowerCase() })
      .select("+password tokenVersion")
      .lean();

    if (!user) {
      await bcrypt.compare(
        password,
        "$2b$10$invalidhashxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      );
      return res
        .status(401)
        .json({ success: false, error: "Invalid email or password." });
    }

    const isMatch = await bcrypt.compare(password, user.password!);
    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, error: "Invalid email or password." });
    }

    const token = signToken({
      id: user._id.toString(),
      email: user.email,
      tokenVersion: user.tokenVersion,
    });

    setTokenCookie(res, token);

    return res.json({
      success: true,
      user: {
        id: user._id,
        email: user.email,
        displayName: user.displayName,
        avatar: user.avatar,
      },
    });
  } catch (err) {
    console.error("[auth/login]", err);
    res.status(500).json({ success: false, error: "Login failed." });
  }
};

// ── Logout ────────────────────────────────────────────────────────────────────
export const logoutUser = async (req: Request, res: Response) => {
  try {
    User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } }).catch(
      (err) => console.error("[logout] tokenVersion update failed:", err),
    );

    clearTokenCookie(res);
    return res.json({ success: true, message: "Logged out successfully." });
  } catch (err) {
    console.error("[auth/logout]", err);
    res.status(500).json({ success: false, error: "Logout failed." });
  }
};

// ── Me ────────────────────────────────────────────────────────────────────────
export const getMe = async (req: Request, res: Response) => {
  return res.json({ success: true, user: req.user });
};
