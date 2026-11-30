import { randomBytes, randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { ApiError } from "../utils/api-error";
import { asyncHandler } from "../utils/async-handler";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/jwt";
import { Mechanic } from "../models/Mechanic";
import { User } from "../models/User";
import { RegistrationOtp } from "../models/RegistrationOtp";
import { env } from "../config/env";
import { sendRegistrationOtp } from "../services/sms";
import { hashOtp, hashRegistrationToken, matchesOtp, OTP_MAX_ATTEMPTS, OTP_RESEND_COOLDOWN_MS, OTP_TTL_MS } from "../utils/otp";

function buildAuthResponse(user: { _id: unknown; role: string }) {
  const payload = { id: String(user._id), role: user.role as "customer" | "mechanic" | "admin" };
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
  };
}

function sanitizeUser(user: { _id: unknown; name: string; email?: string | null; phone: string; role: string; status?: string }) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email ?? null,
    phone: user.phone,
    role: user.role,
    status: user.status,
  };
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export const requestRegistrationOtp = asyncHandler(async (req, res) => {
  const { phone } = req.body as { phone: string };

  if (await User.exists({ phone, phoneVerified: true })) {
    throw new ApiError(409, "Mobile number is already registered. Please log in.");
  }

  if (!env.OTP_HASH_SECRET) {
    throw new ApiError(503, "SMS verification is not configured. Please contact support.");
  }

  const now = new Date();
  const salt = randomBytes(16).toString("hex");
  const otp = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);
  const challengeFilter = {
    phone,
    $or: [{ lastSentAt: { $lte: new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS) } }, { lastSentAt: { $exists: false } }],
  };

  let challenge;
  try {
    challenge = await RegistrationOtp.findOneAndUpdate(
      challengeFilter,
      {
        $set: {
          phone,
          otpHash: hashOtp(phone, otp, salt, env.OTP_HASH_SECRET),
          otpSalt: salt,
          attempts: 0,
          expiresAt,
          lastSentAt: now,
          purgeAt: new Date(expiresAt.getTime() + OTP_TTL_MS),
        },
        $unset: { verifiedAt: 1, verificationTokenHash: 1 },
      },
      { returnDocument: "after", upsert: true, runValidators: true },
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ApiError(429, "Please wait 60 seconds before requesting another OTP.");
    }
    throw error;
  }

  if (!challenge) {
    throw new ApiError(429, "Please wait 60 seconds before requesting another OTP.");
  }

  try {
    await sendRegistrationOtp(phone, otp);
  } catch (error) {
    await RegistrationOtp.deleteOne({ _id: challenge._id, otpHash: hashOtp(phone, otp, salt, env.OTP_HASH_SECRET) });
    throw error;
  }

  res.json({ success: true, message: "OTP sent. It expires in 5 minutes.", cooldownSeconds: OTP_RESEND_COOLDOWN_MS / 1000 });
});

export const verifyRegistrationOtp = asyncHandler(async (req, res) => {
  const { phone, otp } = req.body as { phone: string; otp: string };
  const challenge = await RegistrationOtp.findOne({ phone }).select("+otpHash +otpSalt");

  if (!challenge || challenge.expiresAt.getTime() <= Date.now()) {
    if (challenge) {
      await RegistrationOtp.deleteOne({ _id: challenge._id, otpHash: challenge.otpHash });
    }
    throw new ApiError(410, "OTP has expired. Request a new code.");
  }

  if (!env.OTP_HASH_SECRET) {
    throw new ApiError(503, "SMS verification is not configured. Please contact support.");
  }

  const isValidOtp = matchesOtp(phone, otp, challenge.otpSalt, challenge.otpHash, env.OTP_HASH_SECRET);

  if (challenge.verifiedAt) {
    if (!isValidOtp) {
      throw new ApiError(409, "This number is already verified. Continue registration or request a new code.");
    }

    const verificationToken = randomBytes(32).toString("base64url");
    const tokenExpiresAt = new Date(Date.now() + OTP_TTL_MS);
    const updated = await RegistrationOtp.updateOne(
      { _id: challenge._id, otpHash: challenge.otpHash, verifiedAt: { $exists: true } },
      { $set: { verificationTokenHash: hashRegistrationToken(verificationToken), purgeAt: tokenExpiresAt } },
    );
    if (updated.matchedCount !== 1) {
      throw new ApiError(410, "OTP has expired. Request a new code.");
    }
    res.json({ success: true, message: "Mobile number verified.", verificationToken });
    return;
  }

  if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
    throw new ApiError(429, "Too many incorrect OTP attempts. Request a new code.");
  }

  if (!isValidOtp) {
    const updated = await RegistrationOtp.findOneAndUpdate(
      { _id: challenge._id, otpHash: challenge.otpHash, attempts: { $lt: OTP_MAX_ATTEMPTS }, verifiedAt: { $exists: false } },
      { $inc: { attempts: 1 } },
      { returnDocument: "after" },
    );
    if (!updated || updated.attempts >= OTP_MAX_ATTEMPTS) {
      throw new ApiError(429, "Too many incorrect OTP attempts. Request a new code.");
    }
    throw new ApiError(400, `Invalid OTP. ${OTP_MAX_ATTEMPTS - updated.attempts} attempts remaining.`);
  }

  const verificationToken = randomBytes(32).toString("base64url");
  const now = new Date();
  const verified = await RegistrationOtp.findOneAndUpdate(
    {
      _id: challenge._id,
      otpHash: challenge.otpHash,
      attempts: { $lt: OTP_MAX_ATTEMPTS },
      expiresAt: { $gt: now },
      verifiedAt: { $exists: false },
    },
    {
      $set: {
        verifiedAt: now,
        verificationTokenHash: hashRegistrationToken(verificationToken),
        purgeAt: new Date(now.getTime() + OTP_TTL_MS),
      },
    },
    { returnDocument: "after" },
  );

  if (!verified) {
    throw new ApiError(409, "OTP could not be verified. Request a new code and try again.");
  }

  res.json({ success: true, message: "Mobile number verified.", verificationToken });
});

export const register = asyncHandler(async (req, res) => {
  const { name, password, role, serviceCategories, verificationToken } = req.body as {
    name: string;
    password: string;
    role: "customer" | "mechanic";
    serviceCategories?: string[];
    verificationToken: string;
  };
  const verificationTokenHash = hashRegistrationToken(verificationToken);
  const challengeFilter = {
    verificationTokenHash,
    verifiedAt: { $exists: true, $ne: null },
    purgeAt: { $gt: new Date() },
  };
  const challenge = await RegistrationOtp.findOne(challengeFilter);

  if (!challenge) {
    throw new ApiError(410, "Phone verification has expired or was already used. Request a new code.");
  }

  if (await User.exists({ phone: challenge.phone, phoneVerified: true })) {
    throw new ApiError(409, "Mobile number is already registered. Please log in.");
  }

  const consumedChallenge = await RegistrationOtp.findOneAndDelete(challengeFilter);
  if (!consumedChallenge) {
    throw new ApiError(410, "Phone verification has expired or was already used. Request a new code.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name,
    passwordHash,
    phone: consumedChallenge.phone,
    phoneVerified: true,
    role,
  }).catch((error: unknown) => {
    if (isDuplicateKeyError(error)) {
      throw new ApiError(409, "Mobile number is already registered. Please log in.");
    }
    throw error;
  });

  const tokens = buildAuthResponse(user);
  user.refreshTokens = [tokens.refreshToken];
  await user.save();

  if (role === "mechanic") {
    await Mechanic.create({
      user: user._id,
      businessName: `${name} Roadside Care`,
      serviceCategories: serviceCategories?.length ? serviceCategories : ["Breakdown Repair", "Battery Jump Start"],
      verificationDocuments: [],
      availability: false,
    });
  }

  res.status(201).json({
    success: true,
    user: sanitizeUser(user),
    ...tokens,
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, phone, password } = req.body as { email?: string; phone?: string; password: string };
  const user = await User.findOne(phone ? { phone, phoneVerified: true } : { email: email?.toLowerCase() }).select("+passwordHash +refreshTokens");

  if (!user) {
    throw new ApiError(401, "Invalid mobile number/email or password");
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);

  if (!isValid) {
    throw new ApiError(401, "Invalid mobile number/email or password");
  }

  const tokens = buildAuthResponse(user);
  user.refreshTokens = [...(user.refreshTokens ?? []).slice(-4), tokens.refreshToken];
  await user.save();

  res.json({
    success: true,
    user: sanitizeUser(user),
    ...tokens,
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  const payload = verifyRefreshToken(refreshToken);
  const user = await User.findById(payload.id).select("+refreshTokens");

  if (!user || !user.refreshTokens?.includes(refreshToken)) {
    throw new ApiError(401, "Invalid refresh token");
  }

  const tokens = buildAuthResponse(user);
  user.refreshTokens = [...user.refreshTokens.filter((token) => token !== refreshToken).slice(-4), tokens.refreshToken];
  await user.save();

  res.json({ success: true, ...tokens });
});

export const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (refreshToken) {
    await User.findByIdAndUpdate(req.user?.id, { $pull: { refreshTokens: refreshToken } });
  }

  res.json({ success: true, message: "Logged out successfully" });
});

export const forgotPassword = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    message: "If the account exists, password reset instructions will be sent.",
  });
});

export const profile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user?.id).select("-refreshTokens");

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  res.json({ success: true, user: sanitizeUser(user) });
});
