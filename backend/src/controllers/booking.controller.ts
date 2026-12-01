import { Types } from "mongoose";
import { ApiError } from "../utils/api-error";
import { asyncHandler } from "../utils/async-handler";
import { Booking } from "../models/Booking";
import { Invoice } from "../models/Invoice";
import { Mechanic } from "../models/Mechanic";
import { Notification } from "../models/Notification";
import { Service } from "../models/Service";
import { User } from "../models/User";
import { Vehicle } from "../models/Vehicle";
import { emitBookingStatusUpdate, emitNewBooking } from "../socket";
import { env } from "../config/env";
import { calculateApproximateAmount, distanceInKm, getFreshCoordinates, isValidCoordinates } from "../utils/distance";

function createBookingCode() {
  return `RAA-${Math.floor(10000 + Math.random() * 90000)}`;
}

function serializeWithoutEstimate<T extends { toObject: () => Record<string, unknown> }>(booking: T) {
  const result = booking.toObject();
  delete result.estimate;
  return result;
}

function serializeForCustomer<T extends { toObject: () => Record<string, unknown> }>(booking: T) {
  const result = serializeWithoutEstimate(booking);
  delete result.finalServiceAmount;
  return result;
}

export const createBooking = asyncHandler(async (req, res) => {
  const service = req.body.serviceId
    ? await Service.findById(req.body.serviceId)
    : req.body.serviceType
      ? await Service.findOne({ name: req.body.serviceType })
      : null;

  if (req.body.serviceId && !service) {
    throw new ApiError(404, "Service not found");
  }

  const vehicle = req.body.vehicleId
    ? await Vehicle.findOne({ _id: req.body.vehicleId, user: req.user?.id })
    : null;
  if (req.body.vehicleId && !vehicle) {
    throw new ApiError(404, "Vehicle not found for this customer");
  }

  const customer = await User.findById(req.user?.id).select("phone");
  if (!customer) throw new ApiError(404, "Customer account not found");
  const serviceType = req.body.problemCategory || req.body.serviceType || service?.name;
  if (!serviceType) throw new ApiError(400, "A problem category is required");
  const createdAt = new Date();
  const isLegacyRequest = !req.body.problemCategory;

  const booking = await Booking.create({
    code: createBookingCode(),
    customer: req.user?.id,
    vehicle: req.body.vehicleId,
    service: service?._id,
    serviceType,
    vehicleType: req.body.vehicleType || vehicle?.type || "Vehicle",
    vehicleName: req.body.vehicleName || vehicle?.name || "Customer vehicle",
    registrationNumber: req.body.registrationNumber || vehicle?.registrationNumber,
    problemCategory: req.body.problemCategory || serviceType,
    faultDescription: req.body.faultDescription || req.body.notes || serviceType,
    customerPhone: req.body.customerPhone || customer.phone,
    customerLocation: {
      ...(req.body.customerLocation.coordinates ? { type: "Point" } : {}),
      coordinates: req.body.customerLocation.coordinates,
      address: req.body.customerLocation.address,
    },
    status: isLegacyRequest ? "Requested" : "Waiting for mechanic",
    statusHistory: [{
      status: isLegacyRequest ? "Requested" : "Waiting for mechanic",
      changedAt: createdAt,
      changedBy: req.user?.id,
    }],
    notes: req.body.notes,
  });

  await Notification.create({
    user: req.user?.id,
    title: "Booking created",
    message: "We are notifying available nearby mechanics.",
    channel: "in-app",
    metadata: { booking: booking._id },
  });

  const populatedBooking = await Booking.findById(booking._id)
    .populate("customer", "name email phone")
    .populate("vehicle")
    .populate("service")
    .populate({ path: "mechanic", populate: { path: "user", select: "name email phone" } });

  if (populatedBooking) {
    emitNewBooking(populatedBooking);
  }

  res.status(201).json({
    success: true,
    booking: populatedBooking ? serializeForCustomer(populatedBooking) : serializeForCustomer(booking),
  });
});

export const bookingHistory = asyncHandler(async (req, res) => {
  if (req.user?.role === "mechanic") {
    const mechanic = await Mechanic.findOne({ user: req.user.id });
    if (!mechanic) {
      throw new ApiError(404, "Mechanic profile not found");
    }

    const assignedBookings = mechanic.verificationStatus === "verified"
      ? await Booking.find({ mechanic: mechanic._id })
        .populate("customer", "name email phone")
        .populate("vehicle")
        .populate("service")
        .populate({ path: "mechanic", populate: { path: "user", select: "name email phone" } })
        .sort({ createdAt: -1 })
        .limit(50)
      : [];
    let availableBookings: typeof assignedBookings = [];
    if (mechanic.verificationStatus === "verified" && mechanic.availability) {
      const availableFilter = {
        status: { $in: ["Waiting for mechanic", "Requested"] as const },
        mechanic: null,
        rejectedByMechanics: { $ne: mechanic._id },
      };
      const currentCoordinates = getFreshCoordinates(mechanic.currentLocation);
      if (isValidCoordinates(currentCoordinates)) {
        const nearbyBookings = await Booking.find({
          ...availableFilter,
          customerLocation: {
            $near: {
              $geometry: { type: "Point" as const, coordinates: currentCoordinates },
              $maxDistance: env.DISPATCH_RADIUS_KM * 1000,
            },
          },
        })
          .populate("customer", "name email phone")
          .populate("vehicle")
          .populate("service")
          .populate({ path: "mechanic", populate: { path: "user", select: "name email phone" } })
          .limit(50);
        const bookingsWithoutCoordinates = await Booking.find({
          ...availableFilter,
          "customerLocation.coordinates": { $exists: false },
        })
          .populate("customer", "name email phone")
          .populate("vehicle")
          .populate("service")
          .populate({ path: "mechanic", populate: { path: "user", select: "name email phone" } })
          .sort({ createdAt: -1 })
          .limit(50);
        availableBookings = [...nearbyBookings, ...bookingsWithoutCoordinates];
      } else {
        availableBookings = await Booking.find(availableFilter)
          .populate("customer", "name email phone")
          .populate("vehicle")
          .populate("service")
          .populate({ path: "mechanic", populate: { path: "user", select: "name email phone" } })
          .sort({ createdAt: -1 })
          .limit(50);
      }
    }

    const seenIds = new Set<string>();
    const bookings = [...assignedBookings, ...availableBookings]
      .filter((booking) => {
        const id = String(booking._id);
        if (seenIds.has(id)) return false;
        seenIds.add(id);
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 50);
    const mechanicCoordinates = getFreshCoordinates(mechanic.currentLocation);
    const responseBookings = bookings.map((booking) => {
      const result = booking.toObject();
      delete result.estimate;
      const isAvailableOrder = !booking.mechanic &&
        ["Waiting for mechanic", "Requested"].includes(booking.status);
      if (!isAvailableOrder) return result;

      delete result.customerPhone;
      const distanceKm = distanceInKm(booking.customerLocation?.coordinates, mechanicCoordinates);
      return {
        ...result,
        customer: { name: "Customer" },
        approximateDistanceKm: distanceKm === null ? null : Number(distanceKm.toFixed(1)),
        approximateAmount: distanceKm === null
          ? null
          : calculateApproximateAmount(distanceKm, env.ASSISTANCE_BASE_FEE, env.ASSISTANCE_PER_KM_RATE),
      };
    });
    return res.json({ success: true, bookings: responseBookings });
  }

  const filter = req.user?.role === "customer" ? { customer: req.user.id } : {};
  const bookings = await Booking.find(filter)
    .populate("customer", "name email phone")
    .populate("vehicle")
    .populate("service")
    .populate({ path: "mechanic", populate: { path: "user", select: "name email phone" } })
    .sort({ createdAt: -1 })
    .limit(50);

  const responseBookings = req.user?.role === "customer"
    ? bookings.map(serializeForCustomer)
    : bookings.map(serializeWithoutEstimate);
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
    const hasBeenRejected = mechanic && (booking.rejectedByMechanics || []).some(
      (mechanicId) => String(mechanicId) === String(mechanic._id),
    );
    const openDistance = distanceInKm(
      booking.customerLocation?.coordinates,
      getFreshCoordinates(mechanic?.currentLocation),
    );
    const canViewOpenRequest = Boolean(
      mechanic &&
      mechanic.verificationStatus === "verified" &&
      mechanic.availability &&
      ["Waiting for mechanic", "Requested"].includes(booking.status) &&
      !assignedMechanicId &&
      !hasBeenRejected &&
      (openDistance === null || openDistance <= env.DISPATCH_RADIUS_KM),
    );
    if (
      !mechanic ||
      mechanic.verificationStatus !== "verified" ||
      (assignedMechanicId !== String(mechanic._id) && !canViewOpenRequest)
    ) {
      throw new ApiError(403, "You are not authorized to view this booking");
    }
  }

  if (req.user?.role === "mechanic" && !booking.mechanic) {
    const mechanic = await Mechanic.findOne({ user: req.user.id });
    const distanceKm = distanceInKm(
      booking.customerLocation?.coordinates,
      getFreshCoordinates(mechanic?.currentLocation),
    );
    const result = booking.toObject();
    delete result.estimate;
    delete result.customerPhone;
    return res.json({
      success: true,
      booking: {
        ...result,
        customer: { name: "Customer" },
        approximateDistanceKm: distanceKm === null ? null : Number(distanceKm.toFixed(1)),
        approximateAmount: distanceKm === null
          ? null
          : calculateApproximateAmount(distanceKm, env.ASSISTANCE_BASE_FEE, env.ASSISTANCE_PER_KM_RATE),
      },
    });
  }
  res.json({
    success: true,
    booking: req.user?.role === "customer" ? serializeForCustomer(booking) : serializeWithoutEstimate(booking),
  });
});

export const rejectBooking = asyncHandler(async (req, res) => {
  const bookingId = String(req.params.id);
  if (!Types.ObjectId.isValid(bookingId)) {
    throw new ApiError(400, "Invalid booking id");
  }

  const mechanic = await Mechanic.findOne({ user: req.user?.id });
  if (!mechanic || mechanic.verificationStatus !== "verified" || !mechanic.availability) {
    throw new ApiError(403, "A verified mechanic profile is required");
  }
  const requestedBooking = await Booking.findById(bookingId);
  if (!requestedBooking) throw new ApiError(404, "Booking not found");
  const rejectDistance = distanceInKm(
    requestedBooking.customerLocation?.coordinates,
    getFreshCoordinates(mechanic.currentLocation),
  );
  if (rejectDistance !== null && rejectDistance > env.DISPATCH_RADIUS_KM) {
    throw new ApiError(403, "This request is outside your dispatch area");
  }

  const booking = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      status: { $in: ["Waiting for mechanic", "Requested"] },
      mechanic: null,
      rejectedByMechanics: { $ne: mechanic._id },
    },
    { $addToSet: { rejectedByMechanics: mechanic._id } },
    { returnDocument: "after", includeResultMetadata: false },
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
  if (!booking) throw new ApiError(404, "Booking not found");
  const requestedStatus = req.body.status as string;

  if (req.user?.role === "customer") {
    if (String(booking.customer) !== req.user.id) {
      throw new ApiError(403, "Customers can only update their own bookings");
    }
    if (
      requestedStatus !== "Cancelled" ||
      !["Waiting for mechanic", "Requested"].includes(booking.status) ||
      booking.mechanic
    ) {
      throw new ApiError(403, "Customers may only cancel unassigned requests");
    }
  } else {
    const mechanic = await Mechanic.findOne({ user: req.user?.id });
    if (!mechanic || mechanic.verificationStatus !== "verified") {
      throw new ApiError(403, "A verified mechanic profile is required");
    }

    if (["Mechanic accepted", "Accepted"].includes(requestedStatus)) {
      if (!mechanic.availability) throw new ApiError(403, "Go online before accepting a request");
      const distanceKm = distanceInKm(
        booking.customerLocation?.coordinates,
        getFreshCoordinates(mechanic.currentLocation),
      );
      if (distanceKm !== null && distanceKm > env.DISPATCH_RADIUS_KM) {
        throw new ApiError(403, "This request is outside your dispatch area");
      }
      const estimate = distanceKm === null
        ? undefined
        : {
            basePrice: env.ASSISTANCE_BASE_FEE,
            distanceFee: Math.round(distanceKm * env.ASSISTANCE_PER_KM_RATE * 100) / 100,
            total: calculateApproximateAmount(distanceKm, env.ASSISTANCE_BASE_FEE, env.ASSISTANCE_PER_KM_RATE),
            distanceKm: Number(distanceKm.toFixed(2)),
            approximate: true,
          };
      const acceptedStatus: typeof booking.status = booking.status === "Requested" ? "Accepted" : "Mechanic accepted";
      const acceptedAt = new Date();
      const acceptUpdate: Record<string, unknown> = {
        $set: {
          mechanic: mechanic._id,
          status: acceptedStatus,
          acceptedAt,
          ...(estimate ? { estimate } : {}),
        },
        $push: {
          statusHistory: {
            status: acceptedStatus,
            changedAt: acceptedAt,
            changedBy: new Types.ObjectId(req.user!.id),
          },
        },
      };
      const acceptedBooking = await Booking.findOneAndUpdate(
        {
          _id: booking._id,
          status: booking.status,
          mechanic: null,
          rejectedByMechanics: { $ne: mechanic._id },
        },
        acceptUpdate,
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
      if (updatedBooking) emitBookingStatusUpdate(acceptedBooking._id.toString(), updatedBooking);
      return res.json({
        success: true,
        booking: updatedBooking
          ? serializeWithoutEstimate(updatedBooking)
          : serializeWithoutEstimate(acceptedBooking),
      });
    }

    if (String(booking.mechanic) !== String(mechanic._id)) {
      throw new ApiError(403, "Mechanics can only update assigned bookings");
    }
    const allowedTransitions: Record<string, string[]> = {
      "Mechanic accepted": ["Mechanic travelling"],
      "Mechanic travelling": ["Mechanic arrived"],
      "Mechanic arrived": ["Work in progress"],
      "Work in progress": ["Work completed"],
      Accepted: ["Mechanic On The Way"],
      "Mechanic On The Way": ["Arrived"],
      Arrived: ["Repair Started"],
      "Repair Started": ["Completed"],
    };
    if (!allowedTransitions[booking.status]?.includes(requestedStatus)) {
      throw new ApiError(409, `Cannot change booking status from ${booking.status} to ${requestedStatus}`);
    }
  }

  const currentStatus = booking.status;
  const isNewWorkflowCompletion = requestedStatus === "Work completed";
  const finalStatus = (isNewWorkflowCompletion ? "Booking completed" : requestedStatus) as typeof booking.status;
  const changedAt = new Date();
  const statusHistory = isNewWorkflowCompletion
    ? [
        { status: "Work completed", changedAt, changedBy: new Types.ObjectId(req.user!.id) },
        { status: "Booking completed", changedAt, changedBy: new Types.ObjectId(req.user!.id) },
      ]
    : [{ status: finalStatus, changedAt, changedBy: new Types.ObjectId(req.user!.id) }];
  const update: Record<string, unknown> = {
    $set: {
      status: finalStatus,
      ...(req.body.repairNotes ? { repairNotes: req.body.repairNotes } : {}),
      ...(finalStatus === "Completed" || finalStatus === "Booking completed"
        ? { finalServiceAmount: req.body.finalServiceAmount }
        : {}),
      ...(finalStatus === "Completed" || finalStatus === "Booking completed" ? { completedAt: changedAt } : {}),
    },
    $push: { statusHistory: { $each: statusHistory } },
  };
  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: currentStatus, ...(req.user?.role === "mechanic" ? { mechanic: booking.mechanic } : {}) },
    update,
    { returnDocument: "after" },
  );
  if (!updated) throw new ApiError(409, "Booking status changed; refresh and try again");

  if (
    (finalStatus === "Completed" || finalStatus === "Booking completed") &&
    updated.mechanic
  ) {
    await Mechanic.findByIdAndUpdate(updated.mechanic, {
      $inc: {
        completedJobs: 1,
        earningsToday: updated.finalServiceAmount,
        totalEarnings: updated.finalServiceAmount,
      },
    });

    await Invoice.findOneAndUpdate(
      { booking: updated._id },
      {
        booking: updated._id,
        customer: updated.customer,
        mechanic: updated.mechanic,
        lineItems: [{ label: "Final service amount", amount: updated.finalServiceAmount }],
        subtotal: updated.finalServiceAmount,
        tax: 0,
        discount: 0,
        total: updated.finalServiceAmount,
        paymentStatus: "pending",
      },
      { upsert: true, returnDocument: "after" },
    );
  }

  const updatedBooking = await Booking.findById(updated._id)
    .populate("customer", "name email phone")
    .populate("vehicle")
    .populate("service")
    .populate({ path: "mechanic", populate: { path: "user", select: "name email phone" } });
  if (updatedBooking) emitBookingStatusUpdate(updated._id.toString(), updatedBooking);
  const responseBooking = updatedBooking || updated;
  res.json({
    success: true,
    booking: req.user?.role === "customer"
      ? serializeForCustomer(responseBooking)
      : serializeWithoutEstimate(responseBooking),
  });
});
