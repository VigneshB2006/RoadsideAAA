import { Types } from "mongoose";
import { ApiError } from "../utils/api-error";
import { asyncHandler } from "../utils/async-handler";
import { Booking } from "../models/Booking";
import { Invoice } from "../models/Invoice";
import { Mechanic } from "../models/Mechanic";
import { Notification } from "../models/Notification";
import { Service } from "../models/Service";
import { Vehicle } from "../models/Vehicle";
import { emitBookingStatusUpdate, emitNewBooking } from "../socket";

function createBookingCode() {
  return `RAA-${Math.floor(10000 + Math.random() * 90000)}`;
}

export const createBooking = asyncHandler(async (req, res) => {
  const service = req.body.serviceId
    ? await Service.findById(req.body.serviceId)
    : await Service.findOne({ name: req.body.serviceType });

  if (req.body.serviceId && !service) {
    throw new ApiError(404, "Service not found");
  }

  if (req.body.vehicleId) {
    const vehicle = await Vehicle.findOne({ _id: req.body.vehicleId, user: req.user?.id });
    if (!vehicle) {
      throw new ApiError(404, "Vehicle not found for this customer");
    }
  }

  const basePrice = service?.basePrice ?? 799;
  const mechanic = req.body.mechanicId
    ? await Mechanic.findOne({
        _id: req.body.mechanicId,
        availability: true,
        verificationStatus: "verified",
        serviceCategories: req.body.serviceType,
      })
    : await Mechanic.findOne({
        availability: true,
        verificationStatus: "verified",
        serviceCategories: req.body.serviceType,
      }).sort({ ratingAverage: -1, completedJobs: -1 });

  if (req.body.mechanicId && !mechanic) {
    throw new ApiError(409, "Selected mechanic is unavailable for this service");
  }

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
    if (!mechanic) {
      throw new ApiError(404, "Mechanic profile not found");
    }

    const accessibleBookings: Record<string, unknown>[] = [];
    if (mechanic.verificationStatus === "verified") {
      accessibleBookings.push({ mechanic: mechanic._id });
    }
    if (mechanic.verificationStatus === "verified" && mechanic.availability) {
      accessibleBookings.push({
        status: "Requested",
        mechanic: null,
        rejectedByMechanics: { $ne: mechanic._id },
      });
    }
    filter = accessibleBookings.length ? { $or: accessibleBookings } : { _id: { $exists: false } };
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

  const responseBookings = req.user?.role === "mechanic"
    ? bookings.map((booking) => booking.status === "Requested" && !booking.mechanic
      ? { ...booking.toObject(), customer: { name: "Customer" }, vehicle: null }
      : booking)
    : bookings;

  res.json({ success: true, bookings: responseBookings });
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
    const assignedMechanicId = booking.mechanic
      ? String((booking.mechanic as { _id?: Types.ObjectId })._id || booking.mechanic)
      : undefined;
    const hasBeenRejected = mechanic && booking.rejectedByMechanics.some(
      (mechanicId) => String(mechanicId) === String(mechanic._id),
    );
    const canViewOpenRequest = Boolean(
      mechanic &&
      mechanic.verificationStatus === "verified" &&
      mechanic.availability &&
      booking.status === "Requested" &&
      !assignedMechanicId &&
      !hasBeenRejected,
    );
    if (
      !mechanic ||
      mechanic.verificationStatus !== "verified" ||
      (assignedMechanicId !== String(mechanic._id) && !canViewOpenRequest)
    ) {
      throw new ApiError(403, "You are not authorized to view this booking");
    }
  }

  const responseBooking = req.user?.role === "mechanic" && booking.status === "Requested" && !booking.mechanic
    ? { ...booking.toObject(), customer: { name: "Customer" }, vehicle: null }
    : booking;
  res.json({ success: true, booking: responseBooking });
});

export const rejectBooking = asyncHandler(async (req, res) => {
  const bookingId = String(req.params.id);
  if (!Types.ObjectId.isValid(bookingId)) {
    throw new ApiError(400, "Invalid booking id");
  }

  const mechanic = await Mechanic.findOne({ user: req.user?.id });
  if (!mechanic || mechanic.verificationStatus !== "verified") {
    throw new ApiError(403, "A verified mechanic profile is required");
  }

  const booking = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      status: "Requested",
      mechanic: null,
      rejectedByMechanics: { $ne: mechanic._id },
    },
    { $addToSet: { rejectedByMechanics: mechanic._id } },
    { returnDocument: "after" },
  );

  if (!booking) {
    throw new ApiError(409, "This request is no longer available to reject");
  }

  res.json({ success: true, booking });
});

export const updateBookingStatus = asyncHandler(async (req, res) => {
  const bookingId = String(req.params.id);
  if (!Types.ObjectId.isValid(bookingId)) {
    throw new ApiError(400, "Invalid booking id");
  }

  const booking = await Booking.findById(bookingId);

  if (!booking) {
    throw new ApiError(404, "Booking not found");
  }

  const nextStatus = req.body.status as string;
  if (req.user?.role === "customer") {
    if (String(booking.customer) !== req.user.id) {
      throw new ApiError(403, "Customers can only update their own bookings");
    }
    if (nextStatus !== "Cancelled" || booking.status !== "Requested" || booking.mechanic) {
      throw new ApiError(403, "Customers may only cancel unassigned requests");
    }
  }

  if (req.user?.role === "mechanic") {
    const mechanic = await Mechanic.findOne({ user: req.user.id });
    if (!mechanic || mechanic.verificationStatus !== "verified") {
      throw new ApiError(403, "A verified mechanic profile is required");
    }

    if (nextStatus === "Accepted") {
      if (!mechanic.availability) {
        throw new ApiError(403, "Go online before accepting a request");
      }

      const acceptedBooking = await Booking.findOneAndUpdate(
        {
          _id: booking._id,
          status: "Requested",
          mechanic: null,
          rejectedByMechanics: { $ne: mechanic._id },
        },
        { $set: { mechanic: mechanic._id, status: "Accepted", acceptedAt: new Date() } },
        { returnDocument: "after" },
      );
      if (!acceptedBooking) {
        throw new ApiError(409, "This request has already been accepted or is unavailable");
      }
      const updatedBooking = await Booking.findById(acceptedBooking._id)
        .populate("customer", "name email phone")
        .populate("vehicle")
        .populate("service")
        .populate({ path: "mechanic", populate: { path: "user", select: "name email phone" } });
      if (updatedBooking) {
        emitBookingStatusUpdate(acceptedBooking._id.toString(), updatedBooking);
      }
      return res.json({ success: true, booking: updatedBooking || acceptedBooking });
    }

    if (String(booking.mechanic) !== String(mechanic._id)) {
      throw new ApiError(403, "Mechanics can only update assigned bookings");
    }

    const allowedTransitions: Record<string, string[]> = {
      Accepted: ["Mechanic On The Way"],
      "Mechanic On The Way": ["Arrived"],
      Arrived: ["Repair Started"],
      "Repair Started": ["Completed"],
    };
    if (!allowedTransitions[booking.status]?.includes(nextStatus)) {
      throw new ApiError(409, `Cannot change booking status from ${booking.status} to ${nextStatus}`);
    }
  }

  booking.status = nextStatus as typeof booking.status;
  if (req.body.repairNotes) {
    booking.repairNotes = req.body.repairNotes;
  }
  booking.acceptedAt = req.body.status === "Accepted" && !booking.acceptedAt ? new Date() : booking.acceptedAt;
  booking.completedAt = req.body.status === "Completed" ? new Date() : booking.completedAt;
  await booking.save();

  if (nextStatus === "Completed" && booking.status !== "Completed" && booking.mechanic) {
    const totalAmount = booking.estimate?.total || 799;
    await Mechanic.findByIdAndUpdate(booking.mechanic, {
      $inc: { completedJobs: 1, earningsToday: totalAmount, totalEarnings: totalAmount },
    });
  }

  if (nextStatus === "Completed" || nextStatus === "Repair Completed" || nextStatus === "Payment Pending") {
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
      { upsert: true, returnDocument: "after" },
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
