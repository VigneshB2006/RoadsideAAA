import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  forgotPassword,
  login,
  logout,
  profile,
  refresh,
  register,
  requestRegistrationOtp,
  verifyRegistrationOtp,
} from "../controllers/auth.controller";
import { authenticate } from "../middleware/auth.middleware";
import { validate } from "../middleware/validate.middleware";
import { loginSchema, otpRequestSchema, otpVerifySchema, refreshTokenSchema, registerSchema } from "../utils/schemas";
import { env } from "../config/env";

export const authRoutes = Router();

const authAttemptLimit = rateLimit({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many sign-in or registration attempts. Please wait before trying again.",
    });
  },
});

const otpRequestLimit = rateLimit({
  windowMs: env.OTP_REQUEST_RATE_LIMIT_WINDOW_MS,
  limit: env.OTP_REQUEST_RATE_LIMIT_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many OTP requests. Please wait before trying again.",
    });
  },
});

const otpVerifyLimit = rateLimit({
  windowMs: env.OTP_VERIFY_RATE_LIMIT_WINDOW_MS,
  limit: env.OTP_VERIFY_RATE_LIMIT_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many OTP verification attempts. Please wait before trying again.",
    });
  },
});

authRoutes.post("/register", authAttemptLimit, validate(registerSchema), register);
authRoutes.post("/login", authAttemptLimit, validate(loginSchema), login);
authRoutes.post("/otp/request", otpRequestLimit, validate(otpRequestSchema), requestRegistrationOtp);
authRoutes.post("/otp/verify", otpVerifyLimit, validate(otpVerifySchema), verifyRegistrationOtp);
authRoutes.post("/forgot-password", forgotPassword);
authRoutes.post("/refresh", validate(refreshTokenSchema), refresh);
authRoutes.post("/logout", authenticate, logout);
authRoutes.get("/profile", authenticate, profile);
