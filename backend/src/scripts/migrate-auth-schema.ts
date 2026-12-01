import mongoose from "mongoose";
import { connectDatabase } from "../config/db";
import { User } from "../models/User";

export async function runAuthSchemaMigration() {
  await connectDatabase();
  await User.init();

  const indexes = await User.collection.indexes();
  const emailIndexes = indexes.filter(
    (index) => Object.keys(index.key).length === 1 && index.key.email === 1,
  );
  const hasCorrectEmailIndex = emailIndexes.some(
    (index) => index.name === "email_present_unique" &&
      index.unique === true &&
      index.partialFilterExpression?.email?.$type === "string",
  );
  if (!hasCorrectEmailIndex) {
    await User.collection.createIndex(
      { email: 1 },
      {
        name: "email_present_unique",
        unique: true,
        partialFilterExpression: { email: { $type: "string" } },
      },
    );
  }
  for (const index of emailIndexes) {
    if (index.name && index.name !== "email_present_unique") {
      await User.collection.dropIndex(index.name);
    }
  }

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
