import { Schema, model, type InferSchemaType, Types } from "mongoose";

export type UserRole = "customer" | "mechanic" | "admin";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, required: true, trim: true },
    role: { type: String, enum: ["customer", "mechanic", "admin"], default: "customer", index: true },
    avatarUrl: String,
    preferredLanguage: { type: String, default: "en" },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
    favoriteMechanics: [{ type: Types.ObjectId, ref: "Mechanic" }],
    refreshTokens: [{ type: String, select: false }],
  },
  { timestamps: true },
);

export type UserDocument = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };
export const User = model("User", userSchema);
