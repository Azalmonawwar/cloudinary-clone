// config/jwt.ts
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET!;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "14d";

export interface JwtPayload {
  id: string;
  email: string;
  tokenVersion: number;
}

// Generate token
export const signToken = (payload: JwtPayload): string => {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

// Verify token
export const verifyToken = (token: string): JwtPayload => {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
};

// Set JWT as httpOnly cookie
export const setTokenCookie = (res: any, token: string) => {
  res.cookie("token", token, {
    httpOnly: true, // JS can't access it
    secure: process.env.NODE_ENV === "production", // HTTPS only in prod
    sameSite: process.env.NODE_ENV === "production" ? "strict" : "lax",
    maxAge: 14 * 24 * 60 * 60 * 1000, // 14 days
  });
};

// Clear cookie on logout
export const clearTokenCookie = (res: any) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "strict" : "lax",
  });
};
