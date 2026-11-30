import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/api-error";
import { verifyAccessToken } from "../utils/jwt";
import { User } from "../models/User";
import { asyncHandler } from "../utils/async-handler";
import type { UserRole } from "../models/User";

export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;

  if (!token) {
    throw new ApiError(401, "Authentication token required");
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new ApiError(401, "Invalid or expired authentication token");
  }

  const account = await User.findById(payload.id).select("role status");
  if (!account) {
    throw new ApiError(401, "Account no longer exists");
  }
  if (account.status !== "active") {
    throw new ApiError(403, "This account is suspended");
  }
  if (account.role !== payload.role) {
    throw new ApiError(401, "Account permissions changed. Sign in again.");
  }

  req.user = { id: String(account._id), role: account.role };
  next();
});

export function authorize(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required"));
    }

    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, "You do not have permission to perform this action"));
    }

    return next();
  };
}
