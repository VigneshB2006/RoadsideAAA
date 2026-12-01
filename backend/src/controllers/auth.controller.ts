import bcrypt from "bcryptjs";
import { ApiError } from "../utils/api-error";
import { asyncHandler } from "../utils/async-handler";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/jwt";
import { Mechanic } from "../models/Mechanic";
import { User } from "../models/User";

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

function isDuplicateKeyError(error: unknown): error is {
  code: number;
  keyPattern?: Record<string, unknown>;
  keyValue?: Record<string, unknown>;
  message?: string;
} {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

function isDuplicatePhoneError(error: { keyPattern?: Record<string, unknown>; keyValue?: Record<string, unknown> }) {
  return new Set([
    ...Object.keys(error.keyPattern ?? {}),
    ...Object.keys(error.keyValue ?? {}),
  ]).has("phone");
}

function logDuplicateKeyConflict(error: {
  code: number;
  keyPattern?: Record<string, unknown>;
  keyValue?: Record<string, unknown>;
  message?: string;
}) {
  const indexName = error.message?.match(/\bindex:\s+([^\s]+)\s+dup key:/i)?.[1] ?? "unknown";
  const keyFields = [...new Set([
    ...Object.keys(error.keyPattern ?? {}),
    ...Object.keys(error.keyValue ?? {}),
  ])];

  console.error("[auth.register] MongoDB duplicate-key conflict", {
    code: error.code,
    indexName,
    keyFields,
  });
}

export const register = asyncHandler(async (req, res) => {
  const { name, phone, password, role, serviceCategories } = req.body as {
    name: string;
    phone: string;
    password: string;
    role: "customer" | "mechanic";
    serviceCategories?: string[];
  };

  if (await User.exists({ phone })) {
    throw new ApiError(
      409,
      "Mobile number is already registered. Please log in.",
      undefined,
      "PHONE_ALREADY_REGISTERED",
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name,
    passwordHash,
    phone,
    phoneVerified: true,
    role,
  }).catch((error: unknown) => {
    if (isDuplicateKeyError(error)) {
      logDuplicateKeyConflict(error);
      if (isDuplicatePhoneError(error)) {
        throw new ApiError(
          409,
          "Mobile number is already registered. Please log in.",
          undefined,
          "PHONE_ALREADY_REGISTERED",
        );
      }
      throw new ApiError(
        409,
        "Registration could not be completed because of a conflicting user record.",
        undefined,
        "REGISTRATION_CONFLICT",
      );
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
  const { phone, password } = req.body as { phone: string; password: string };
  const user = await User.findOne({ phone }).select("+passwordHash +refreshTokens");

  if (!user) {
    throw new ApiError(401, "Invalid mobile number or password");
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);

  if (!isValid) {
    throw new ApiError(401, "Invalid mobile number or password");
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
