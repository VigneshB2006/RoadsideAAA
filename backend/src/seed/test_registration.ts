import assert from "node:assert/strict";
import { createServer } from "node:http";
import mongoose from "mongoose";

const REQUIRED_TEST_DATABASE = "roadside-aaa-registration-test";

async function runRegistrationTests() {
  const testMongoUri = process.env.TEST_MONGO_URI;
  if (!testMongoUri) {
    throw new Error(
      `Set TEST_MONGO_URI to a dedicated ${REQUIRED_TEST_DATABASE} database before running this test.`,
    );
  }
  const databaseName = decodeURIComponent(new URL(testMongoUri).pathname.replace(/^\/+/, ""));
  if (databaseName !== REQUIRED_TEST_DATABASE) {
    throw new Error(`TEST_MONGO_URI must target the dedicated ${REQUIRED_TEST_DATABASE} database.`);
  }

  Object.assign(process.env, {
    NODE_ENV: "test",
    MONGO_URI: testMongoUri,
    CLIENT_ORIGIN: "http://127.0.0.1:3000",
    AUTH_RATE_LIMIT_MAX: "100",
  });

  const [{ app }, { connectDatabase }, { User }, { runAuthSchemaMigration }] = await Promise.all([
    import("../app.js"),
    import("../config/db.js"),
    import("../models/User.js"),
    import("../scripts/migrate-auth-schema.js"),
  ]);
  let server: ReturnType<typeof createServer> | undefined;
  let connected = false;
  const runTag = `${Date.now().toString().slice(-7)}${Math.floor(Math.random() * 10)}`;
  const phones = [`+1555${runTag}01`, `+1555${runTag}02`];

  try {
    await connectDatabase();
    connected = true;

    const existingUsers = await User.estimatedDocumentCount();
    if (existingUsers !== 0) {
      throw new Error(
        `Refusing to run against ${REQUIRED_TEST_DATABASE}: the users collection is not empty.`,
      );
    }

    await User.collection.createIndex(
      { email: 1 },
      { name: "email_1", unique: true },
    );

    server = createServer(app);
    await new Promise<void>((resolve, reject) => {
      server?.once("error", reject);
      server?.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Could not determine the registration test server address.");
    }
    const authRoot = `http://127.0.0.1:${address.port}/api/auth`;

    const register = async (name: string, phone: string) => {
      const response = await fetch(`${authRoot}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          password: "RegistrationPassw0rd!",
          role: "customer",
        }),
      });
      return {
        response,
        body: await response.json() as {
          code?: string;
          message?: string;
          user?: { id: string; phone: string };
        },
      };
    };

    const firstRegistration = await register("Registration Test One", phones[0]);
    assert.equal(firstRegistration.response.status, 201);
    assert.equal(firstRegistration.body.user?.phone, phones[0], "API response must preserve the submitted phone number");

    const diagnostics: unknown[][] = [];
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => diagnostics.push(args);
    let preMigrationRegistration: Awaited<ReturnType<typeof register>>;
    try {
      preMigrationRegistration = await register("Registration Test Two", phones[1]);
    } finally {
      console.error = originalConsoleError;
    }
    assert.equal(preMigrationRegistration.response.status, 409);
    assert.equal(preMigrationRegistration.body.code, "REGISTRATION_CONFLICT");
    assert.notEqual(preMigrationRegistration.body.code, "PHONE_ALREADY_REGISTERED");
    const diagnosticText = JSON.stringify(diagnostics);
    assert.match(diagnosticText, /"code":11000/);
    assert.match(diagnosticText, /email_1/);
    assert.match(diagnosticText, /"email"/);
    assert.equal(diagnosticText.includes(phones[0]), false);
    assert.equal(diagnosticText.includes(phones[1]), false);
    assert.doesNotMatch(diagnosticText, /RegistrationPassw0rd!/);

    const firstMigration = await runAuthSchemaMigration();
    const secondMigration = await runAuthSchemaMigration();
    assert.equal(firstMigration.database, REQUIRED_TEST_DATABASE);
    assert.equal(firstMigration.collection, "users");
    assert.deepEqual(firstMigration.issues, []);
    assert.equal(secondMigration.database, REQUIRED_TEST_DATABASE);
    assert.equal(secondMigration.collection, "users");
    assert.deepEqual(secondMigration.issues, []);
    assert.equal(
      firstMigration.indexes.some((index) =>
        index.name === "email_present_unique" &&
        index.unique &&
        index.partialFilterExpression &&
        "email" in index.partialFilterExpression &&
        typeof index.partialFilterExpression.email === "object" &&
        index.partialFilterExpression.email !== null &&
        "$type" in index.partialFilterExpression.email &&
        index.partialFilterExpression.email.$type === "string",
      ),
      true,
    );
    const indexes = await User.collection.indexes();
    const emailIndex = indexes.find((index) => index.name === "email_present_unique");
    assert.equal(emailIndex?.unique, true);
    assert.equal(emailIndex?.partialFilterExpression?.email?.$type, "string");
    assert.equal(indexes.some((index) => index.name === "email_1"), false);
    assert.equal(await User.countDocuments({ phone: phones[0] }), 1, "migration reruns must preserve existing users");
    const phoneIndex = indexes.find((index) => index.name === "phone_verified_unique");
    assert.equal(phoneIndex?.unique, true);
    assert.equal(phoneIndex?.partialFilterExpression?.phoneVerified, true);

    const secondRegistration = await register("Registration Test Two", phones[1]);
    assert.equal(secondRegistration.response.status, 201);
    assert.equal(secondRegistration.body.user?.phone, phones[1]);
    assert.notEqual(firstRegistration.body.user?.id, secondRegistration.body.user?.id);

    const duplicateRegistration = await register("Duplicate Registration", phones[0]);
    assert.equal(duplicateRegistration.response.status, 409);
    assert.equal(duplicateRegistration.body.code, "PHONE_ALREADY_REGISTERED");
    assert.match(duplicateRegistration.body.message || "", /Mobile number is already registered/);
    assert.equal(await User.countDocuments({ phone: { $in: phones } }), 2);

    console.log("Registration tests passed: two distinct phone numbers register; the same phone is rejected as a duplicate.");
  } finally {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server?.close((error) => error ? reject(error) : resolve());
      });
    }
    if (connected) {
      await User.deleteMany({ phone: { $in: phones } });
    }
    await mongoose.disconnect();
  }
}

runRegistrationTests().catch((error: unknown) => {
  console.error("Registration tests failed:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
});
