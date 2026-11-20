import { Schema, model, type InferSchemaType, Types } from "mongoose";

const serviceSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    basePrice: { type: Number, required: true, min: 0 },
    averageEtaMinutes: { type: Number, default: 18 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type ServiceDocument = InferSchemaType<typeof serviceSchema> & { _id: Types.ObjectId };
export const Service = model("Service", serviceSchema);
