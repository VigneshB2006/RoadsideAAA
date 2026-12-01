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
    database: mongoose.connection.name || "unknown",
    collection: User.collection.collectionName,
    errorName,
    errorCode,
    errorCodeName,
    causeName,
    indexName,
  });
}

export async function verifyAuthSchemaIndexes() {
  const indexes = await User.collection.indexes();
  const emailIndexes = indexes.filter(
    (index) => Object.keys(index.key).length === 1 && index.key.email === 1,
  );
  const hasCorrectEmailIndex = emailIndexes.some(
    (index) => index.name === "email_present_unique" &&
      index.unique === true &&
      index.partialFilterExpression?.email?.$type === "string",
  );
  const obsoleteEmailIndexes = emailIndexes.filter(
    (index) => index.name !== "email_present_unique" &&
      index.unique === true &&
      index.sparse !== true &&
      !index.partialFilterExpression,
  );
  const issues: string[] = [];

  if (!hasCorrectEmailIndex) {
    issues.push("Missing corrected partial unique email index email_present_unique.");
  }
  if (obsoleteEmailIndexes.length > 0) {
    issues.push(
      `Obsolete non-sparse unique email index(es): ${
        obsoleteEmailIndexes.map((index) => index.name ?? "unnamed").join(", ")
      }.`,
    );
  }

  return {
    database: mongoose.connection.name || "unknown",
    collection: User.collection.collectionName,
    issues,
    indexes: indexes.map((index) => ({
      name: index.name ?? "unnamed",
      key: index.key,
      unique: index.unique ?? false,
      sparse: index.sparse ?? false,
      partialFilterExpression: index.partialFilterExpression ?? null,
    })),
  };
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

    operation = "verify corrected email index before removing legacy indexes";
    const indexesAfterCreate = await User.collection.indexes();
    const correctedEmailIndex = indexesAfterCreate.find(
      (index) => index.name === "email_present_unique" &&
        index.key.email === 1 &&
        index.unique === true &&
        index.partialFilterExpression?.email?.$type === "string",
    );
    if (!correctedEmailIndex) {
      throw new Error("Corrected partial unique email index was not present after creation.");
    }

    const obsoleteEmailIndexes = indexesAfterCreate.filter(
      (index) => Object.keys(index.key).length === 1 &&
        index.key.email === 1 &&
        index.name !== "email_present_unique" &&
        index.unique === true &&
        index.sparse !== true &&
        !index.partialFilterExpression,
    );
    for (const index of obsoleteEmailIndexes) {
      if (index.name) {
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
    operation = "verify final User indexes";
    const verification = await verifyAuthSchemaIndexes();
    if (verification.issues.length > 0) {
      throw new Error(verification.issues.join(" "));
    }
    return verification;
  } catch (error) {
    reportMigrationFailure(error, operation);
    throw error;
  }
}

async function main() {
  const isDryRun = process.argv.includes("--dry-run");
  try {
    if (isDryRun) {
      await connectDatabase();
      const verification = await verifyAuthSchemaIndexes();
      console.log(
        "[auth-schema-migration] read-only index inspection",
        JSON.stringify(verification, null, 2),
      );
      if (verification.issues.length > 0) {
        process.exitCode = 1;
      }
      return;
    }

    const verification = await runAuthSchemaMigration();
    console.log(
      "[auth-schema-migration] verified User indexes",
      JSON.stringify(verification, null, 2),
    );
    console.log("Auth schema indexes are ready.");
  } catch {
    console.error(
      isDryRun
        ? "Auth schema inspection failed; see the preceding safe diagnostic."
        : "Auth schema migration failed; see the preceding safe diagnostic.",
    );
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  void main();
}
