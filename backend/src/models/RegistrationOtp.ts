import { Schema, model, type InferSchemaType, Types } from "mongoose";

const registrationOtpSchema = new Schema(
  {
    phone: { type: String, required: true, unique: true },
    otpHash: { type: String, required: true, select: false },
    otpSalt: { type: String, required: true, select: false },
    attempts: { type: Number, required: true, default: 0 },
    expiresAt: { type: Date, required: true },
    lastSentAt: { type: Date, required: true },
    verifiedAt: Date,
    verificationTokenHash: { type: String, select: false },
    purgeAt: { type: Date, required: true },
  },
  { timestamps: true, collection: "registration_otps" },
);

registrationOtpSchema.index({ verificationTokenHash: 1 }, { unique: true, sparse: true });
registrationOtpSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

export type RegistrationOtpDocument = InferSchemaType<typeof registrationOtpSchema> & { _id: Types.ObjectId };
export const RegistrationOtp = model("RegistrationOtp", registrationOtpSchema);
