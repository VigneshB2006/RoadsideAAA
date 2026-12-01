import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env";
import { authRoutes } from "./routes/auth.routes";
import { adminRoutes } from "./routes/admin.routes";
import { bookingRoutes } from "./routes/booking.routes";
import { mechanicRoutes } from "./routes/mechanic.routes";
import { notificationRoutes } from "./routes/notification.routes";
import { serviceRoutes } from "./routes/service.routes";
import { vehicleRoutes } from "./routes/vehicle.routes";
import { errorHandler, notFound } from "./middleware/error.middleware";

export const app = express();

app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);
app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
    credentials: true,
  }),
);
app.use(
  rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.RATE_LIMIT_MAX,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: "Too many requests. Please wait before trying again.",
      });
    },
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));

app.get("/", (_req, res) => {
  res.json({
    success: true,
    service: "roadside-aaa-api",
    status: "ok",
    message: "Roadside AAA API is running",
  });
});

app.get("/health", (_req, res) => {
  res.json({ success: true, service: "roadside-aaa-api", status: "ok" });
});

app.get("/api", (_req, res) => {
  res.json({
    success: true,
    service: "roadside-aaa-api",
    status: "ok",
    message: "Roadside AAA API routes are available under /api",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api", authRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/booking", bookingRoutes);
app.use("/api/mechanics", mechanicRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);

app.use(notFound);
app.use(errorHandler);
