import { Router } from "express";
import { asyncHandler } from "../utils/async-handler";
import { Service } from "../models/Service";

export const serviceRoutes = Router();

serviceRoutes.get("/", asyncHandler(async (_req, res) => {
  const services = await Service.find({ active: true }).sort({ basePrice: 1 });
  res.json({ success: true, services });
}));
