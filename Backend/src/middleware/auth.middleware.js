import jwt from "jsonwebtoken";
import User from "../models/user.model.js";

export const protectRoute = async (req, res, next) => {
  try {
    const token = req.cookies?.jwt;
    if (!token) {
      return res.status(401).json({ message: "Unauthorized - No token provided" });
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is not configured");
      return res.status(500).json({ message: "Internal server error" });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      const message =
        jwtError.name === "TokenExpiredError"
          ? "Unauthorized - Token expired"
          : "Unauthorized - Invalid token";
      return res.status(401).json({ message });
    }

    if (!decoded?.userId) {
      return res.status(401).json({ message: "Unauthorized - Invalid token" });
    }

    const user = await User.findById(decoded.userId).select("-password");
    if (!user) {
      return res.status(401).json({ message: "Unauthorized - User not found" });
    }

    // Invalidate sessions issued before the user's most recent password reset
    if (
      user.passwordChangedAt &&
      typeof decoded.iat === "number" &&
      decoded.iat * 1000 < user.passwordChangedAt.getTime() - 1000
    ) {
      return res.status(401).json({ message: "Unauthorized - Please log in again" });
    }

    req.user = user;
    return next();
  } catch (error) {
    console.error("Error in protectRoute middleware:", error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};
