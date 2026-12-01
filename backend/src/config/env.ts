import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(5000),
  MONGO_URI: z.string().default("mongodb://127.0.0.1:27017/roadside-aaa"),
  JWT_SECRET: z.string().min(16).default("development-access-secret-change-me"),
  JWT_REFRESH_SECRET: z.string().min(16).default("development-refresh-secret-change-me"),
  JWT_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
  CLIENT_ORIGIN: z.string().default("http://localhost:3000"),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().default(1000),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().default(20),
  ASSISTANCE_BASE_FEE: z.coerce.number().nonnegative().default(300),
  ASSISTANCE_PER_KM_RATE: z.coerce.number().nonnegative().default(40),
  DISPATCH_RADIUS_KM: z.coerce.number().positive().default(50),
}).superRefine((config, ctx) => {
  if (config.NODE_ENV !== "production") return;

  for (const key of ["MONGO_URI", "JWT_SECRET", "JWT_REFRESH_SECRET", "CLIENT_ORIGIN"] as const) {
    if (!process.env[key]?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: [key],
        message: `Must be explicitly configured in production`,
      });
    }
  }

  for (const key of ["JWT_SECRET", "JWT_REFRESH_SECRET"] as const) {
    if (config[key].length < 32 || /^(development-|replace-with|your-)/i.test(config[key])) {
      ctx.addIssue({
        code: "custom",
        path: [key],
        message: "Production JWT secrets must be at least 32 characters and must not be placeholders",
      });
    }
  }

  if (config.JWT_SECRET === config.JWT_REFRESH_SECRET) {
    ctx.addIssue({
      code: "custom",
      path: ["JWT_REFRESH_SECRET"],
      message: "Production access and refresh secrets must be different",
    });
  }

  if (!config.CLIENT_ORIGIN.startsWith("https://")) {
    ctx.addIssue({
      code: "custom",
      path: ["CLIENT_ORIGIN"],
      message: "Production client origin must use HTTPS",
    });
  }

  if (/^mongodb(?:\+srv)?:\/\/(?:localhost|127\.0\.0\.1)(?=[:/]|$)/i.test(config.MONGO_URI)) {
    ctx.addIssue({
      code: "custom",
      path: ["MONGO_URI"],
      message: "Production MongoDB URI must not point to a local database",
    });
  }
});

export const env = envSchema.parse(process.env);
