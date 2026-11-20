import { ApiError } from "../utils/api-error";
import { asyncHandler } from "../utils/async-handler";
import { Vehicle } from "../models/Vehicle";

export const listVehicles = asyncHandler(async (req, res) => {
  const filter = req.user?.role === "admin" ? {} : { user: req.user?.id };
  const vehicles = await Vehicle.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, vehicles });
});

export const createVehicle = asyncHandler(async (req, res) => {
  const vehicle = await Vehicle.create({
    ...req.body,
    user: req.user?.id,
  });

  res.status(201).json({ success: true, vehicle });
});

export const updateVehicle = asyncHandler(async (req, res) => {
  const filter = req.user?.role === "admin" ? { _id: req.params.id } : { _id: req.params.id, user: req.user?.id };
  const vehicle = await Vehicle.findOneAndUpdate(filter, req.body, { new: true, runValidators: true });

  if (!vehicle) {
    throw new ApiError(404, "Vehicle not found");
  }

  res.json({ success: true, vehicle });
});

export const deleteVehicle = asyncHandler(async (req, res) => {
  const filter = req.user?.role === "admin" ? { _id: req.params.id } : { _id: req.params.id, user: req.user?.id };
  const vehicle = await Vehicle.findOneAndDelete(filter);

  if (!vehicle) {
    throw new ApiError(404, "Vehicle not found");
  }

  res.json({ success: true, message: "Vehicle deleted" });
});
