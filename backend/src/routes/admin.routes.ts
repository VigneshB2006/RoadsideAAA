import { Router } from "express";
import { analytics, dashboard, verificationRequests, verifyMechanic } from "../controllers/admin.controller";
import { authenticate, authorize } from "../middleware/auth.middleware";
import { validate } from "../middleware/validate.middleware";
import { verifyMechanicSchema } from "../utils/schemas";

export const adminRoutes = Router();

adminRoutes.use(authenticate, authorize("admin"));
adminRoutes.get("/dashboard", dashboard);
adminRoutes.get("/analytics", analytics);
adminRoutes.get("/verification-requests", verificationRequests);
adminRoutes.put("/verify-mechanic/:id", validate(verifyMechanicSchema), verifyMechanic);
