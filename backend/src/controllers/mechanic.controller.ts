import { asyncHandler } from "../utils/async-handler";
import { ApiError } from "../utils/api-error";
import { Booking } from "../models/Booking";
import { Location } from "../models/Location";
import { Mechanic } from "../models/Mechanic";
import { Invoice } from "../models/Invoice";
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
  const updatedAt = new Date();
  const mechanic = await Mechanic.findOneAndUpdate(
    { user: req.user?.id, verificationStatus: "verified" },
    {
      currentLocation: {
        type: "Point",
        coordinates: req.body.coordinates,
        address: req.body.address,
        updatedAt,
      },
    },
    { returnDocument: "after" },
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
    status: {
      $in: [
        "Mechanic accepted",
        "Mechanic travelling",
        "Mechanic arrived",
        "Work in progress",
        "Accepted",
        "Mechanic On The Way",
        "Arrived",
        "Repair Started",
      ],
    },
  });

  for (const booking of activeBookings) {
    booking.mechanicLocation = {
      type: "Point",
      coordinates: req.body.coordinates,
      address: req.body.address,
      updatedAt,
    };
    await booking.save();

    emitMechanicLocation(booking._id.toString(), {
      coordinates: req.body.coordinates,
      address: req.body.address,
    }, String(booking.customer), String(mechanic.user));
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

export const getMechanicEarnings = asyncHandler(async (req, res) => {
  const mechanic = await Mechanic.findOne({ user: req.user?.id });
  if (!mechanic) throw new ApiError(404, "Mechanic profile not found");

  const completedBookings = await Booking.find({
    mechanic: mechanic._id,
    status: { $in: ["Booking completed", "Completed"] },
  }).sort({ completedAt: -1, createdAt: -1 });
  const invoices = await Invoice.find({ mechanic: mechanic._id }).select("booking paymentStatus");
  const paymentStatusByBooking = new Map(
    invoices.map((invoice) => [String(invoice.booking), invoice.paymentStatus]),
  );
  const jobs = completedBookings.map((booking) => ({
    bookingId: booking._id,
    code: booking.code,
    bookingDate: booking.completedAt || booking.createdAt,
    earnings: booking.finalServiceAmount ?? null,
    paymentStatus: paymentStatusByBooking.get(String(booking._id)) || "unavailable",
  }));
  const totalEarnings = jobs.reduce((total, job) => total + (job.earnings ?? 0), 0);

  res.json({
    success: true,
    earnings: {
      completedJobs: completedBookings.length,
      totalEarnings,
      jobs,
    },
  });
});
