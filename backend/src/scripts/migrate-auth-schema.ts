import mongoose from "mongoose";
import { connectDatabase } from "../config/db";
import { User } from "../models/User";

function reportMigrationFailure(error: unknown, operation: string) {
  const errorRecord = typeof error === "object" && error !== null ? error : undefined;
  const causeRecord = errorRecord && "cause" in errorRecord &&
    typeof errorRecord.cause === "object" && errorRecord.cause !== null
    ? errorRecord.cause
    : undefined;
  const errorName = errorRecord && "name" in errorRecord && typeof errorRecord.name === "string"
    ? errorRecord.name
    : "UnknownError";
  const topLevelCode = errorRecord && "code" in errorRecord &&
    (typeof errorRecord.code === "number" || typeof errorRecord.code === "string")
    ? errorRecord.code
    : undefined;
  const causeCode = causeRecord && "code" in causeRecord &&
    (typeof causeRecord.code === "number" || typeof causeRecord.code === "string")
    ? causeRecord.code
    : undefined;
  const errorCode = topLevelCode ?? causeCode ?? "unavailable";
  const errorCodeName = errorRecord && "codeName" in errorRecord && typeof errorRecord.codeName === "string"
    ? errorRecord.codeName
    : "unavailable";
  const causeName = causeRecord && "name" in causeRecord && typeof causeRecord.name === "string"
    ? causeRecord.name
    : "unavailable";
  const message = errorRecord && "message" in errorRecord && typeof errorRecord.message === "string"
    ? errorRecord.message
    : "";
  const indexName = errorRecord && "indexName" in errorRecord && typeof errorRecord.indexName === "string"
    ? errorRecord.indexName
    : message.match(/\bindex:\s+([^\s,;]+)/i)?.[1] ?? "unknown";

  console.error("[auth-schema-migration] failed", {
    operation,
    errorName,
    errorCode,
    errorCodeName,
    causeName,
    indexName,
  });
}

export async function runAuthSchemaMigration() {
  let operation = "connect to MongoDB";
  try {
    await connectDatabase();
    operation = "initialize User model";
    await User.init();

    operation = "list User indexes";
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
      operation = "create corrected email index";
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
        operation = `drop obsolete email index ${index.name}`;
        await User.collection.dropIndex(index.name);
      }
    }

    operation = "ensure role index";
    await User.collection.createIndex({ role: 1 }, { name: "role_1" });
    operation = "ensure verified-phone index";
    await User.collection.createIndex(
      { phone: 1 },
      {
        name: "phone_verified_unique",
        unique: true,
        partialFilterExpression: { phoneVerified: true },
      },
    );
  } catch (error) {
    reportMigrationFailure(error, operation);
    throw error;
  }
}

async function main() {
  try {
    await runAuthSchemaMigration();
    console.log("Auth schema indexes are ready.");
  } catch {
    console.error("Auth schema migration failed; see the preceding safe diagnostic.");
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  void main();
}
