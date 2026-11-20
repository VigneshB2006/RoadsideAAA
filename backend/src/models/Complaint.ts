import { Schema, model, type InferSchemaType, Types } from "mongoose";

const complaintSchema = new Schema(
  {
    customer: { type: Types.ObjectId, ref: "User", required: true },
    booking: { type: Types.ObjectId, ref: "Booking" },
    title: { type: String, required: true },
    description: { type: String, required: true },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    status: { type: String, enum: ["open", "in_review", "resolved"], default: "open", index: true },
    resolutionNotes: String,
  },
  { timestamps: true },
);

export type ComplaintDocument = InferSchemaType<typeof complaintSchema> & { _id: Types.ObjectId };
export const Complaint = model("Complaint", complaintSchema);
