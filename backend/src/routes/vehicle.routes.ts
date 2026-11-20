import { Router } from "express";
import { createVehicle, deleteVehicle, listVehicles, updateVehicle } from "../controllers/vehicle.controller";
import { authenticate, authorize } from "../middleware/auth.middleware";
import { validate } from "../middleware/validate.middleware";
import { vehicleSchema } from "../utils/schemas";

export const vehicleRoutes = Router();

vehicleRoutes.use(authenticate);
vehicleRoutes.get("/", authorize("customer", "admin"), listVehicles);
vehicleRoutes.post("/", authorize("customer", "admin"), validate(vehicleSchema), createVehicle);
vehicleRoutes.put("/:id", authorize("customer", "admin"), validate(vehicleSchema.partial()), updateVehicle);
vehicleRoutes.delete("/:id", authorize("customer", "admin"), deleteVehicle);
