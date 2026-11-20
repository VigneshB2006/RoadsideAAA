import { Schema, model, type InferSchemaType, Types } from "mongoose";

const invoiceSchema = new Schema(
  {
    booking: { type: Types.ObjectId, ref: "Booking", required: true, unique: true },
    customer: { type: Types.ObjectId, ref: "User", required: true },
    mechanic: { type: Types.ObjectId, ref: "Mechanic" },
    lineItems: [
      {
        label: { type: String, required: true },
        amount: { type: Number, required: true },
      },
    ],
    subtotal: { type: Number, required: true },
    tax: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    paymentStatus: { type: String, enum: ["pending", "paid", "failed"], default: "pending" },
  },
  { timestamps: true },
);

export type InvoiceDocument = InferSchemaType<typeof invoiceSchema> & { _id: Types.ObjectId };
export const Invoice = model("Invoice", invoiceSchema);
