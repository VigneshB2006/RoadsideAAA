import { Schema, model, type InferSchemaType, Types } from "mongoose";

export type UserRole = "customer" | "mechanic" | "admin";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, required: true, trim: true },
    phoneVerified: { type: Boolean, default: false },
    role: { type: String, enum: ["customer", "mechanic", "admin"], default: "customer", index: true },
    avatarUrl: String,
    preferredLanguage: { type: String, default: "en" },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
    favoriteMechanics: [{ type: Types.ObjectId, ref: "Mechanic" }],
    refreshTokens: [{ type: String, select: false }],
  },
  { timestamps: true, autoIndex: false },
);

userSchema.index(
  { phone: 1 },
  {
    unique: true,
    partialFilterExpression: { phoneVerified: true },
    name: "phone_verified_unique",
  },
);
userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: "string" } },
    name: "email_present_unique",
  },
);

export type UserDocument = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };
export const User = model("User", userSchema);
