import { Router } from "express";
import { getMechanicEarnings, getMechanicProfile, listMechanics, updateMechanicLocation, updateMechanicStatus } from "../controllers/mechanic.controller";
import { authenticate, authorize } from "../middleware/auth.middleware";
import { validate } from "../middleware/validate.middleware";
import { locationSchema, mechanicStatusSchema } from "../utils/schemas";

export const mechanicRoutes = Router();

mechanicRoutes.get("/", listMechanics);
mechanicRoutes.get("/me", authenticate, authorize("mechanic"), getMechanicProfile);
mechanicRoutes.get("/earnings", authenticate, authorize("mechanic"), getMechanicEarnings);
mechanicRoutes.put("/location", authenticate, authorize("mechanic"), validate(locationSchema), updateMechanicLocation);
mechanicRoutes.put("/status", authenticate, authorize("mechanic"), validate(mechanicStatusSchema), updateMechanicStatus);
