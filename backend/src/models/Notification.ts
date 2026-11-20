import { Schema, model, type InferSchemaType, Types } from "mongoose";

const notificationSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    channel: { type: String, enum: ["email", "sms", "in-app", "push"], default: "in-app" },
    readAt: Date,
    metadata: Schema.Types.Mixed,
  },
  { timestamps: true },
);

export type NotificationDocument = InferSchemaType<typeof notificationSchema> & { _id: Types.ObjectId };
export const Notification = model("Notification", notificationSchema);
