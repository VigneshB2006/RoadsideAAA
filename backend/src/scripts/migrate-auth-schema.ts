import mongoose from "mongoose";
import { connectDatabase } from "../config/db";
import { RegistrationOtp } from "../models/RegistrationOtp";
import { User } from "../models/User";

export async function runAuthSchemaMigration() {
  await connectDatabase();
  await User.init();
  await RegistrationOtp.init();

  const indexes = await User.collection.indexes();
  const emailIndex = indexes.find((index) => index.key.email === 1);
  if (emailIndex?.name && (emailIndex.unique !== true || emailIndex.sparse !== true)) {
    await User.collection.dropIndex(emailIndex.name);
  }

  await User.collection.createIndex({ email: 1 }, { name: "email_1", unique: true, sparse: true });
  await User.collection.createIndex({ role: 1 }, { name: "role_1" });
  await User.collection.createIndex(
    { phone: 1 },
    {
      name: "phone_verified_unique",
      unique: true,
      partialFilterExpression: { phoneVerified: true },
    },
  );
}

async function main() {
  try {
    await runAuthSchemaMigration();
    console.log("Auth schema indexes are ready.");
  } catch {
    console.error("Auth schema migration failed. Check MongoDB connectivity and index conflicts.");
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  void main();
}
