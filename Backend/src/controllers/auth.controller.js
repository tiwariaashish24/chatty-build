import bcrypt from "bcryptjs";
import { clearToken, createOpaqueToken, generateToken, hashToken } from "../lib/util.js";
import { sendPasswordResetEmail, sendVerificationEmail } from "../lib/mailer.js";
import User from "../models/user.model.js";
import cloudinary from "../lib/cloudinary.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

const normalizeEmail = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const toPublicAuthUser = (user) => ({
  _id: user._id,
  fullName: user.fullName,
  email: user.email,
  profilePic: user.profilePic,
  username: user.username,
  bio: user.bio,
  chatBackground: user.chatBackground,
  isOnline: user.isOnline,
  status: user.status,
  theme: user.theme,
  isEmailVerified: Boolean(user.isEmailVerified),
});

// Signup
export const signup = async (req, res) => {
  const fullName = typeof req.body?.fullName === "string" ? req.body.fullName.trim() : "";
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  try {
    if (!fullName || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: "Please provide a valid email address" });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "Email already exists" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const { rawToken, tokenHash, expiresAt } = createOpaqueToken(EMAIL_VERIFY_TTL_MS);

    const newUser = new User({
      fullName,
      email,
      password: hashedPassword,
      isEmailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: expiresAt,
    });

    await newUser.save();
    generateToken(newUser._id, res);

    // Send verification email asynchronously without blocking account creation
    sendVerificationEmail({ to: newUser.email, fullName: newUser.fullName, token: rawToken }).catch(
      (mailError) => {
        console.error("Failed to send verification email:", mailError.message);
      },
    );

    return res.status(201).json(toPublicAuthUser(newUser));
  } catch (error) {
    console.error("Error in signup:", error.message);
    if (error.code === 11000) {
      return res.status(400).json({ message: "Email already exists" });
    }
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

// Login
export const login = async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  try {
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "Invalid Credentials" });
    }

    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect) {
      return res.status(401).json({ message: "Invalid Credentials" });
    }

    generateToken(user._id, res);
    return res.status(200).json(toPublicAuthUser(user));
  } catch (error) {
    console.error("Error in login controller:", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

// Logout
export const logout = (req, res) => {
  try {
    clearToken(res);
    return res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    console.error("Error in logout controller:", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

// Verify Email via token link
export const verifyEmail = async (req, res) => {
  const rawToken = typeof req.params?.token === "string" ? req.params.token.trim() : "";
  if (!rawToken || rawToken.length < 20) {
    return res.status(400).json({ message: "Invalid verification link" });
  }

  try {
    const tokenHash = hashToken(rawToken);
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    }).select("+emailVerificationTokenHash +emailVerificationExpires");

    if (!user) {
      return res.status(400).json({
        message: "This verification link is invalid or has expired",
      });
    }

    user.isEmailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    return res.status(200).json({
      message: "Email verified successfully",
      user: toPublicAuthUser(user),
    });
  } catch (error) {
    console.error("Error in verifyEmail controller:", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

// Resend Verification Email (requires authenticated user)
export const resendVerification = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select(
      "+emailVerificationTokenHash +emailVerificationExpires",
    );
    if (!user) {
      return res.status(401).json({ message: "Unauthorized - User not found" });
    }

    if (user.isEmailVerified) {
      return res.status(200).json({ message: "Your email is already verified" });
    }

    const { rawToken, tokenHash, expiresAt } = createOpaqueToken(EMAIL_VERIFY_TTL_MS);
    user.emailVerificationTokenHash = tokenHash;
    user.emailVerificationExpires = expiresAt;
    await user.save();

    const delivery = await sendVerificationEmail({
      to: user.email,
      fullName: user.fullName,
      token: rawToken,
    });

    return res.status(200).json({
      message: delivery.previewMode
        ? "Verification link generated (check server console in dev mode)"
        : "Verification email sent! Please check your inbox.",
    });
  } catch (error) {
    console.error("Error in resendVerification controller:", error.message);
    return res.status(500).json({ message: "Could not send verification email" });
  }
};

// Forgot Password — always responds generically to prevent email enumeration
export const forgotPassword = async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const genericMessage =
    "If an account exists for that email address, we've sent a password reset link.";

  if (!email || !EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ message: "Please enter a valid email address" });
  }

  try {
    const user = await User.findOne({ email }).select(
      "+passwordResetTokenHash +passwordResetExpires",
    );

    if (user) {
      const { rawToken, tokenHash, expiresAt } = createOpaqueToken(PASSWORD_RESET_TTL_MS);
      user.passwordResetTokenHash = tokenHash;
      user.passwordResetExpires = expiresAt;
      await user.save();

      await sendPasswordResetEmail({
        to: user.email,
        fullName: user.fullName,
        token: rawToken,
      }).catch((mailError) => {
        console.error("Failed to send password reset email:", mailError.message);
      });
    }

    return res.status(200).json({ message: genericMessage });
  } catch (error) {
    console.error("Error in forgotPassword controller:", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

// Reset Password via token link — invalidates old sessions via passwordChangedAt
export const resetPassword = async (req, res) => {
  const rawToken = typeof req.params?.token === "string" ? req.params.token.trim() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!rawToken || rawToken.length < 20) {
    return res.status(400).json({ message: "Invalid password reset link" });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters" });
  }

  try {
    const tokenHash = hashToken(rawToken);
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    }).select("+passwordResetTokenHash +passwordResetExpires");

    if (!user) {
      return res.status(400).json({
        message: "This password reset link is invalid or has expired",
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpires = undefined;
    user.passwordChangedAt = new Date();
    // Verifying ownership of the reset email link also proves email ownership
    if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      user.emailVerificationTokenHash = undefined;
      user.emailVerificationExpires = undefined;
    }
    await user.save();

    // Clear existing session cookie so user signs in fresh with their new password
    clearToken(res);

    return res.status(200).json({
      message: "Password reset successfully. Please log in with your new password.",
    });
  } catch (error) {
    console.error("Error in resetPassword controller:", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

// Update Profile
export const updateProfile = async (req, res) => {
  try {
    const { profilePic } = req.body;
    const userId = req.user._id;

    if (!profilePic) {
      return res.status(400).json({ message: "Profile pic is required" });
    }

    const uploadResponse = await cloudinary.uploader.upload(profilePic);
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { profilePic: uploadResponse.secure_url },
      { new: true },
    ).select("-password");

    return res.status(200).json(updatedUser);
  } catch (error) {
    console.error("Error in update profile:", error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// Check Authentication
export const checkAuth = (req, res) => {
  try {
    return res.status(200).json(req.user);
  } catch (error) {
    console.error("Error in checkAuth controller:", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};
