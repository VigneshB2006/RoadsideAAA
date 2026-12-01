import { Schema, model, type InferSchemaType, Types } from "mongoose";

export const bookingStatuses = [
  "Waiting for mechanic",
  "Mechanic accepted",
  "Mechanic travelling",
  "Mechanic arrived",
  "Work in progress",
  "Work completed",
  "Booking completed",
  "Requested",
  "Accepted",
  "Mechanic On The Way",
  "Arrived",
  "Repair Started",
  "Repair Completed",
  "Payment Pending",
  "Completed",
  "Cancelled",
] as const;

const locationSchema = {
  type: { type: String, enum: ["Point"], default: undefined },
  coordinates: { type: [Number], default: undefined },
  address: { type: String, required: true },
};

const estimateSchema = new Schema(
  {
    basePrice: { type: Number, required: true },
    distanceFee: { type: Number, default: 0 },
    surgeFee: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    distanceKm: Number,
    approximate: { type: Boolean, default: true },
  },
  { _id: false },
);

const bookingSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, index: true },
    customer: { type: Types.ObjectId, ref: "User", required: true, index: true },
    mechanic: { type: Types.ObjectId, ref: "Mechanic" },
    rejectedByMechanics: [{ type: Types.ObjectId, ref: "Mechanic" }],
    vehicle: { type: Types.ObjectId, ref: "Vehicle" },
    service: { type: Types.ObjectId, ref: "Service" },
    serviceType: { type: String, required: true },
    vehicleType: { type: String, trim: true },
    vehicleName: { type: String, trim: true },
    registrationNumber: { type: String, trim: true, uppercase: true },
    problemCategory: { type: String, trim: true },
    faultDescription: { type: String, trim: true },
    customerPhone: { type: String, trim: true },
    customerLocation: locationSchema,
    mechanicLocation: {
      type: { type: String, enum: ["Point"], default: undefined },
      coordinates: { type: [Number], default: undefined },
      address: String,
      updatedAt: Date,
    },
    status: { type: String, enum: bookingStatuses, default: "Waiting for mechanic", index: true },
    statusHistory: [{
      status: { type: String, enum: bookingStatuses, required: true },
      changedAt: { type: Date, required: true },
      changedBy: { type: Types.ObjectId, ref: "User", required: true },
    }],
    estimate: { type: estimateSchema, default: undefined },
    finalServiceAmount: { type: Number, min: 0 },
    etaMinutes: Number,
    notes: String,
    repairNotes: String,
    acceptedAt: Date,
    completedAt: Date,
  },
  { timestamps: true },
);

bookingSchema.index({ customerLocation: "2dsphere" });
bookingSchema.index({ customer: 1, createdAt: -1 });
bookingSchema.index({ mechanic: 1, status: 1 });

export type BookingDocument = InferSchemaType<typeof bookingSchema> & { _id: Types.ObjectId };
export const Booking = model("Booking", bookingSchema);
