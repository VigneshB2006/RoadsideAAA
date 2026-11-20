import { Router } from "express";
import { listNotifications, markNotificationRead } from "../controllers/notification.controller";
import { authenticate } from "../middleware/auth.middleware";

export const notificationRoutes = Router();

notificationRoutes.use(authenticate);
notificationRoutes.get("/", listNotifications);
notificationRoutes.put("/:id/read", markNotificationRead);
