import { Schema, model, type InferSchemaType, Types } from "mongoose";

export const bookingStatuses = [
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
  type: { type: String, enum: ["Point"], default: "Point" },
  coordinates: { type: [Number], required: true },
  address: { type: String, required: true },
};

const bookingSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, index: true },
    customer: { type: Types.ObjectId, ref: "User", required: true, index: true },
    mechanic: { type: Types.ObjectId, ref: "Mechanic" },
    rejectedByMechanics: [{ type: Types.ObjectId, ref: "Mechanic" }],
    vehicle: { type: Types.ObjectId, ref: "Vehicle" },
    service: { type: Types.ObjectId, ref: "Service" },
    serviceType: { type: String, required: true },
    customerLocation: locationSchema,
    mechanicLocation: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: undefined },
      address: String,
    },
    status: { type: String, enum: bookingStatuses, default: "Requested", index: true },
    estimate: {
      basePrice: { type: Number, required: true },
      distanceFee: { type: Number, default: 0 },
      surgeFee: { type: Number, default: 0 },
      discount: { type: Number, default: 0 },
      total: { type: Number, required: true },
    },
    etaMinutes: { type: Number, default: 18 },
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
