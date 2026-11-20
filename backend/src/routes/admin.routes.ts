import { Router } from "express";
import { analytics, dashboard, verifyMechanic } from "../controllers/admin.controller";
import { authenticate, authorize } from "../middleware/auth.middleware";
import { validate } from "../middleware/validate.middleware";
import { verifyMechanicSchema } from "../utils/schemas";

export const adminRoutes = Router();

adminRoutes.use(authenticate, authorize("admin"));
adminRoutes.get("/dashboard", dashboard);
adminRoutes.get("/analytics", analytics);
adminRoutes.put("/verify-mechanic/:id", validate(verifyMechanicSchema), verifyMechanic);
