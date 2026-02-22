// middleware/auth.ts
import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../config/jwt";
import User from "../db/models/user.model.ts";

export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    // Get token from cookie
    const token = req.cookies.token;

    if (!token) {
      return res
        .status(401)
        .json({ success: false, error: "Not authenticated." });
    }

    // Verify token signature + expiry
    const decoded = verifyToken(token);

    // Check tokenVersion matches DB (invalidates old tokens after logout)
    const user = await User.findById(decoded.id)
      .select("_id email displayName avatar tokenVersion isActive")
      .lean();

    if (!user) {
      return res.status(401).json({ success: false, error: "User not found." });
    }

    if (!user.isActive) {
      return res
        .status(401)
        .json({ success: false, error: "Account deactivated." });
    }

    // ✅ Token version mismatch = user logged out, token is invalidated
    if (user.tokenVersion !== decoded.tokenVersion) {
      return res.status(401).json({
        success: false,
        error: "Token invalidated. Please log in again.",
      });
    }

    req.user = user; // attach to request
    next();
  } catch (err: any) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        error: "Session expired. Please log in again.",
      });
    }
    if (err.name === "JsonWebTokenError") {
      return res.status(401).json({ success: false, error: "Invalid token." });
    }
    return res
      .status(500)
      .json({ success: false, error: "Authentication failed." });
  }
};

export const requireAuthLight = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = req.cookies.token;
    if (!token) {
      return res
        .status(401)
        .json({ success: false, error: "Not authenticated." });
    }

    const decoded = verifyToken(token); // just crypto verify, no DB
    req.user = decoded; // has id, email, tokenVersion
    next();
  } catch (err: any) {
    if (err.name === "TokenExpiredError") {
      return res
        .status(401)
        .json({ success: false, error: "Session expired." });
    }
    return res.status(401).json({ success: false, error: "Invalid token." });
  }
};
