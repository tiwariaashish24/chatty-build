import crypto from "crypto";
import jwt from "jsonwebtoken";

const JWT_COOKIE_NAME = "jwt";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const hashToken = (rawToken) =>
  crypto.createHash("sha256").update(String(rawToken)).digest("hex");

export const createOpaqueToken = (expiresInMs) => {
  const rawToken = crypto.randomBytes(32).toString("hex");
  return {
    rawToken,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + expiresInMs),
  };
};

// COOKIE_SAME_SITE controls cross-site cookie behavior:
//   "strict" (default) — same-origin deployments (combined frontend+backend)
//   "none"   — split deployments where frontend and backend are different
//              origins. Requires Secure cookies, which is enforced below.
const configuredSameSite = (process.env.COOKIE_SAME_SITE || "strict").toLowerCase();
const sameSite = ["strict", "lax", "none"].includes(configuredSameSite)
  ? configuredSameSite
  : "strict";

export const getCookieOptions = () => ({
  httpOnly: true, // Prevent JavaScript access (XSS mitigation)
  sameSite, // Mitigate CSRF; "none"+Secure required for cross-origin deployments
  secure: process.env.NODE_ENV === "production" || sameSite === "none",
  path: "/",
});

export const generateToken = (userId, res) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  const token = jwt.sign({ userId: String(userId) }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });

  res.cookie(JWT_COOKIE_NAME, token, {
    ...getCookieOptions(),
    maxAge: SEVEN_DAYS_MS,
  });

  return token;
};

export const clearToken = (res) => {
  res.clearCookie(JWT_COOKIE_NAME, getCookieOptions());
};

export const parseCookieHeader = (cookieHeader = "") => {
  const cookies = {};
  if (typeof cookieHeader !== "string" || !cookieHeader) return cookies;

  cookieHeader.split(";").forEach((part) => {
    const separatorIdx = part.indexOf("=");
    if (separatorIdx === -1) return;
    const key = part.slice(0, separatorIdx).trim();
    const rawValue = part.slice(separatorIdx + 1).trim();
    if (!key) return;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  });

  return cookies;
};
