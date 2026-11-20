import { Schema, model, type InferSchemaType, Types } from "mongoose";

const vehicleSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    registrationNumber: { type: String, required: true, uppercase: true, trim: true },
    type: { type: String, enum: ["car", "bike", "truck", "suv", "van"], default: "car" },
    make: String,
    model: String,
    year: Number,
    fuelType: { type: String, enum: ["petrol", "diesel", "ev", "hybrid", "cng"] },
    healthScore: { type: Number, default: 84, min: 0, max: 100 },
    lastServiceAt: Date,
  },
  { timestamps: true },
);

vehicleSchema.index({ user: 1, registrationNumber: 1 }, { unique: true });

export type VehicleDocument = InferSchemaType<typeof vehicleSchema> & { _id: Types.ObjectId };
export const Vehicle = model("Vehicle", vehicleSchema);
