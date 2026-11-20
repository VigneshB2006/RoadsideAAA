import { Schema, model, type InferSchemaType, Types } from "mongoose";

const locationSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: "User" },
    mechanic: { type: Types.ObjectId, ref: "Mechanic" },
    booking: { type: Types.ObjectId, ref: "Booking" },
    coordinates: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], required: true },
    },
    address: String,
    source: { type: String, enum: ["customer", "mechanic", "admin"], required: true },
  },
  { timestamps: true },
);

locationSchema.index({ coordinates: "2dsphere" });
locationSchema.index({ booking: 1, createdAt: -1 });

export type LocationDocument = InferSchemaType<typeof locationSchema> & { _id: Types.ObjectId };
export const Location = model("Location", locationSchema);
