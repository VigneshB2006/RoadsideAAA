import { Types } from "mongoose";
import { ApiError } from "../utils/api-error";
import { asyncHandler } from "../utils/async-handler";
import { Booking } from "../models/Booking";
import { Invoice } from "../models/Invoice";
import { Mechanic } from "../models/Mechanic";
import { Notification } from "../models/Notification";
import { Service } from "../models/Service";
import { emitBookingStatusUpdate, emitNewBooking } from "../socket";

function createBookingCode() {
  return `RAA-${Math.floor(10000 + Math.random() * 90000)}`;
}

export const createBooking = asyncHandler(async (req, res) => {
  const service = req.body.serviceId
    ? await Service.findById(req.body.serviceId)
    : await Service.findOne({ name: req.body.serviceType });

  const basePrice = service?.basePrice ?? 799;
  const mechanic = req.body.mechanicId
    ? await Mechanic.findById(req.body.mechanicId)
    : await Mechanic.findOne({
        availability: true,
        verificationStatus: "verified",
        serviceCategories: req.body.serviceType,
      }).sort({ ratingAverage: -1, completedJobs: -1 });

  const estimate = {
    basePrice,
    distanceFee: 120,
    surgeFee: 0,
    discount: req.body.couponCode ? 75 : 0,
    total: basePrice + 120 - (req.body.couponCode ? 75 : 0),
  };

  const booking = await Booking.create({
    code: createBookingCode(),
    customer: req.user?.id,
    mechanic: mechanic?._id,
    vehicle: req.body.vehicleId,
    service: service?._id,
    serviceType: req.body.serviceType,
    customerLocation: {
      type: "Point",
      coordinates: req.body.customerLocation.coordinates,
      address: req.body.customerLocation.address,
    },
    status: mechanic ? "Accepted" : "Requested",
    acceptedAt: mechanic ? new Date() : undefined,
    etaMinutes: mechanic ? 14 : 22,
    estimate,
    notes: req.body.notes,
  });

  await Notification.create({
    user: req.user?.id,
    title: "Booking created",
    message: mechanic ? "A verified mechanic accepted your request." : "We are finding nearby verified mechanics.",
    channel: "in-app",
    metadata: { booking: booking._id },
  });

  const populatedBooking = await Booking.findById(booking._id)
    .populate("customer", "name email phone")
    .populate("vehicle")
    .populate("service")
    .populate({
      path: "mechanic",
      populate: { path: "user", select: "name email phone" },
    });

  if (populatedBooking) {
    emitNewBooking(populatedBooking);
  }

  res.status(201).json({ success: true, booking: populatedBooking || booking });
});

export const bookingHistory = asyncHandler(async (req, res) => {
  let filter: Record<string, unknown> = {};

  if (req.user?.role === "customer") {
    filter = { customer: req.user.id };
  }

  if (req.user?.role === "mechanic") {
    const mechanic = await Mechanic.findOne({ user: req.user.id });
    const mechanicId = mechanic?._id ?? new Types.ObjectId();
    filter = {
      $or: [
        { mechanic: mechanicId },
        { status: "Requested", mechanic: { $exists: false } },
        { status: "Requested", mechanic: null },
      ],
    };
  }

  const bookings = await Booking.find(filter)
    .populate("customer", "name email phone")
    .populate("vehicle")
    .populate("service")
    .populate({
      path: "mechanic",
      populate: { path: "user", select: "name email phone" },
    })
    .sort({ createdAt: -1 })
    .limit(50);

  res.json({ success: true, bookings });
});

export const getBookingById = asyncHandler(async (req, res) => {
  const bookingId = String(req.params.id);
  const isObjectId = Types.ObjectId.isValid(bookingId);

  const query = isObjectId ? { _id: bookingId } : { code: bookingId };
  const booking = await Booking.findOne(query)
    .populate("customer", "name email phone")
    .populate("vehicle")
    .populate("service")
    .populate({
      path: "mechanic",
      populate: { path: "user", select: "name email phone" },
    });

  if (!booking) {
    throw new ApiError(404, "Booking not found");
  }

  // Security Check: Customer owner, assigned mechanic, or admin
  if (req.user?.role === "customer" && String(booking.customer?._id || booking.customer) !== req.user.id) {
    throw new ApiError(403, "You are not authorized to view this booking");
  }

  if (req.user?.role === "mechanic") {
    const mechanic = await Mechanic.findOne({ user: req.user.id });
    if (
      booking.mechanic &&
      String((booking.mechanic as any)._id || booking.mechanic) !== String(mechanic?._id) &&
      booking.status !== "Requested"
    ) {
      throw new ApiError(403, "You are not authorized to view this booking");
    }
  }

  res.json({ success: true, booking });
});

export const updateBookingStatus = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);

  if (!booking) {
    throw new ApiError(404, "Booking not found");
  }

  if (req.user?.role === "customer" && String(booking.customer) !== req.user.id) {
    throw new ApiError(403, "Customers can only update their own bookings");
  }

  if (req.user?.role === "mechanic") {
    const mechanic = await Mechanic.findOne({ user: req.user.id });
    if (!mechanic) {
      throw new ApiError(404, "Mechanic profile not found");
    }

    if (!booking.mechanic) {
      booking.mechanic = mechanic._id;
    }

    if (String(booking.mechanic) !== String(mechanic._id)) {
      throw new ApiError(403, "Mechanics can only update assigned bookings");
    }
  }

  booking.status = req.body.status;
  if (req.body.repairNotes) {
    booking.repairNotes = req.body.repairNotes;
  }
  booking.acceptedAt = req.body.status === "Accepted" && !booking.acceptedAt ? new Date() : booking.acceptedAt;
  booking.completedAt = req.body.status === "Completed" ? new Date() : booking.completedAt;
  await booking.save();

  if (req.body.status === "Completed" && booking.mechanic) {
    const totalAmount = booking.estimate?.total || 799;
    await Mechanic.findByIdAndUpdate(booking.mechanic, {
      $inc: { completedJobs: 1, earningsToday: totalAmount, totalEarnings: totalAmount },
    });
  }

  if (req.body.status === "Repair Completed" || req.body.status === "Payment Pending") {
    const estimate = booking.estimate;
    if (!estimate) {
      throw new ApiError(422, "Booking estimate is missing");
    }

    await Invoice.findOneAndUpdate(
      { booking: booking._id },
      {
        booking: booking._id,
        customer: booking.customer,
        mechanic: booking.mechanic,
        lineItems: [
          { label: booking.serviceType, amount: estimate.basePrice },
          { label: "Distance fee", amount: estimate.distanceFee },
        ],
        subtotal: estimate.basePrice + estimate.distanceFee,
        tax: 0,
        discount: estimate.discount,
        total: estimate.total,
        paymentStatus: "pending",
      },
      { upsert: true, new: true },
    );
  }

  const updatedBooking = await Booking.findById(booking._id)
    .populate("customer", "name email phone")
    .populate("vehicle")
    .populate("service")
    .populate({
      path: "mechanic",
      populate: { path: "user", select: "name email phone" },
    });

  if (updatedBooking) {
    emitBookingStatusUpdate(booking._id.toString(), updatedBooking);
  }

  res.json({ success: true, booking: updatedBooking || booking });
});
