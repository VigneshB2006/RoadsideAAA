import { asyncHandler } from "../utils/async-handler";
import { ApiError } from "../utils/api-error";
import { Booking } from "../models/Booking";
import { Location } from "../models/Location";
import { Mechanic } from "../models/Mechanic";
import { emitMechanicLocation } from "../socket";

export const listMechanics = asyncHandler(async (req, res) => {
  const { lng, lat, service } = req.query;
  const filter: Record<string, unknown> = { verificationStatus: "verified", availability: true };

  if (service) {
    filter.serviceCategories = String(service);
  }

  const query =
    lng && lat
      ? Mechanic.find({
          ...filter,
          currentLocation: {
            $near: {
              $geometry: {
                type: "Point",
                coordinates: [Number(lng), Number(lat)],
              },
              $maxDistance: 25000,
            },
          },
        })
      : Mechanic.find(filter).sort({ ratingAverage: -1, completedJobs: -1 });

  const mechanics = await query.populate("user", "name email phone").limit(25);
  res.json({ success: true, mechanics });
});

export const updateMechanicLocation = asyncHandler(async (req, res) => {
  const mechanic = await Mechanic.findOneAndUpdate(
    { user: req.user?.id, verificationStatus: "verified" },
    {
      currentLocation: {
        type: "Point",
        coordinates: req.body.coordinates,
        address: req.body.address,
        updatedAt: new Date(),
      },
    },
    { new: true },
  );

  if (!mechanic) {
    throw new ApiError(403, "A verified mechanic profile is required");
  }

  await Location.create({
    user: req.user?.id,
    mechanic: mechanic._id,
    coordinates: {
      type: "Point",
      coordinates: req.body.coordinates,
    },
    address: req.body.address,
    source: "mechanic",
  });

  const activeBookings = await Booking.find({
    mechanic: mechanic._id,
    status: { $in: ["Accepted", "Mechanic On The Way", "Arrived", "Repair Started"] },
  });

  for (const booking of activeBookings) {
    booking.mechanicLocation = {
      type: "Point",
      coordinates: req.body.coordinates,
      address: req.body.address,
    };
    await booking.save();

    emitMechanicLocation(booking._id.toString(), {
      coordinates: req.body.coordinates,
      address: req.body.address,
    });
  }

  res.json({ success: true, mechanic });
});

export const getMechanicProfile = asyncHandler(async (req, res) => {
  const mechanic = await Mechanic.findOne({ user: req.user?.id }).populate("user", "name email phone");

  if (!mechanic) {
    return res.status(404).json({ success: false, message: "Mechanic profile not found" });
  }

  res.json({ success: true, mechanic });
});

export const updateMechanicStatus = asyncHandler(async (req, res) => {
  const mechanic = await Mechanic.findOne({ user: req.user?.id });
  if (!mechanic) {
    throw new ApiError(404, "Mechanic profile not found");
  }

  if (req.body.availability && mechanic.verificationStatus !== "verified") {
    throw new ApiError(403, "Your mechanic account must be verified before going online");
  }

  mechanic.availability = req.body.availability;
  await mechanic.save();
  res.json({ success: true, mechanic });
});
