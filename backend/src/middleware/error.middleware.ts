import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/api-error";
import { env } from "../config/env";

export function notFound(req: Request, _res: Response, next: NextFunction) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(error: Error, _req: Request, res: Response, _next: NextFunction) {
  const statusCode = error instanceof ApiError ? error.statusCode : 500;
  const details = error instanceof ApiError ? error.details : undefined;

  res.status(statusCode).json({
    success: false,
    message: error.message || "Internal server error",
    ...(error instanceof ApiError && error.code ? { code: error.code } : {}),
    details,
    stack: env.NODE_ENV === "production" ? undefined : error.stack,
  });
}
