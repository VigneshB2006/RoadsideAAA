import { Schema, model, type InferSchemaType, Types } from "mongoose";

const mechanicSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    businessName: { type: String, required: true, trim: true },
    serviceCategories: [{ type: String, required: true }],
    verificationStatus: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
      index: true,
    },
    verificationDocuments: [
      {
        type: { type: String, required: true },
        url: { type: String, required: true },
        status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
      },
    ],
    availability: { type: Boolean, default: false, index: true },
    ratingAverage: { type: Number, default: 4.8, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0 },
    completedJobs: { type: Number, default: 0 },
    earningsToday: { type: Number, default: 0 },
    totalEarnings: { type: Number, default: 0 },
    currentLocation: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [77.5946, 12.9716] },
      address: String,
      updatedAt: Date,
    },
  },
  { timestamps: true },
);

mechanicSchema.index({ currentLocation: "2dsphere" });

export type MechanicDocument = InferSchemaType<typeof mechanicSchema> & { _id: Types.ObjectId };
export const Mechanic = model("Mechanic", mechanicSchema);
