import type { NextFunction, Request, Response } from "express";
import type { z } from "zod";
import { ApiError } from "../utils/api-error";

export function validate(schema: z.ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      return next(new ApiError(400, "Validation failed", result.error.flatten()));
    }

    const data = result.data as { body?: unknown; params?: Request["params"]; query?: Request["query"] };
    req.body = data.body ?? req.body;
    req.params = data.params ?? req.params;
    if (data.query && typeof req.query === "object" && req.query !== null) {
      Object.assign(req.query, data.query);
    }
    return next();
  };
}
