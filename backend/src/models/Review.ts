import { Schema, model, type InferSchemaType, Types } from "mongoose";

const reviewSchema = new Schema(
  {
    booking: { type: Types.ObjectId, ref: "Booking", required: true, unique: true },
    customer: { type: Types.ObjectId, ref: "User", required: true },
    mechanic: { type: Types.ObjectId, ref: "Mechanic", required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true },
  },
  { timestamps: true },
);

export type ReviewDocument = InferSchemaType<typeof reviewSchema> & { _id: Types.ObjectId };
export const Review = model("Review", reviewSchema);
