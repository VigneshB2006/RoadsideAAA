import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import dns from "node:dns";

dns.setServers(["8.8.8.8", "1.1.1.1"]);

type ApiResult = {
  response: Response;
  body: Record<string, unknown>;
};

async function runAuthOtpTests() {
  const testMongoUri = process.env.TEST_MONGO_URI;
  if (!testMongoUri) {
    throw new Error("Set TEST_MONGO_URI to a dedicated roadside-aaa-otp-test database before running this test.");
  }
  if (new URL(testMongoUri).pathname.replace(/^\//, "") !== "roadside-aaa-otp-test") {
    throw new Error("TEST_MONGO_URI must use the dedicated roadside-aaa-otp-test database.");
  }

  Object.assign(process.env, {
    NODE_ENV: "test",
    MONGO_URI: testMongoUri,
    CLIENT_ORIGIN: "http://127.0.0.1:3000",
    OTP_HASH_SECRET: "integration-test-otp-hash-secret-not-used-outside-tests",
    SMS_PROVIDER: "twilio",
    TWILIO_ACCOUNT_SID: "AC_TEST_ACCOUNT",
    TWILIO_AUTH_TOKEN: "test-auth-token",
    TWILIO_FROM_NUMBER: "+15550000000",
    AUTH_RATE_LIMIT_MAX: "100",
    OTP_REQUEST_RATE_LIMIT_MAX: "100",
    OTP_VERIFY_RATE_LIMIT_MAX: "100",
  });

  const deliveredCodes = new Map<string, string>();
  let failingNumber: string | null = null;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    if (url.hostname !== "api.twilio.com") {
      throw new Error("Unexpected outbound HTTP request during OTP integration tests.");
    }

    const payload = init?.body instanceof URLSearchParams ? init.body : new URLSearchParams(String(init?.body ?? ""));
    const phone = payload.get("To");
    const match = payload.get("Body")?.match(/code is (\d{6})\./);
    if (!phone || !match) {
      throw new Error("SMS request did not contain the expected test message.");
    }
    if (phone === failingNumber) {
      failingNumber = null;
      return new Response(null, { status: 500 });
    }

    deliveredCodes.set(phone, match[1]);
    return new Response(null, { status: 201 });
  };

  let server: ReturnType<typeof createServer> | undefined;
  let clearTestData: (() => Promise<void>) | undefined;
  try {
    const [{ app }, { runAuthSchemaMigration }, { User }, { RegistrationOtp }, { Mechanic }, { Booking }, bcrypt] = await Promise.all([
      import("../app.js"),
      import("../scripts/migrate-auth-schema.js"),
      import("../models/User.js"),
      import("../models/RegistrationOtp.js"),
      import("../models/Mechanic.js"),
      import("../models/Booking.js"),
      import("bcryptjs"),
    ]);

    await runAuthSchemaMigration();
    await User.deleteMany({});
    await RegistrationOtp.deleteMany({});
    await Mechanic.deleteMany({});
    await Booking.deleteMany({});
    clearTestData = async () => {
      await Promise.all([User.deleteMany({}), RegistrationOtp.deleteMany({}), Mechanic.deleteMany({}), Booking.deleteMany({})]);
    };

    server = createServer(app);
    await new Promise<void>((resolve, reject) => {
      server?.once("error", reject);
      server?.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address() as AddressInfo;
    const apiRoot = `http://127.0.0.1:${address.port}/api`;
    const baseUrl = `${apiRoot}/auth`;

    async function post(path: string, value: Record<string, unknown>): Promise<ApiResult> {
      const response = await originalFetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      return { response, body: await response.json() as Record<string, unknown> };
    }

    async function authorizedRequest(
      path: string,
      token: string,
      method = "GET",
      value?: Record<string, unknown>,
    ): Promise<ApiResult> {
      const response = await originalFetch(`${apiRoot}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(value ? { "Content-Type": "application/json" } : {}),
        },
        ...(value ? { body: JSON.stringify(value) } : {}),
      });
      return { response, body: await response.json() as Record<string, unknown> };
    }

    const smsFailurePhone = "+15555550101";
    failingNumber = smsFailurePhone;
    const smsFailure = await post("/otp/request", { phone: smsFailurePhone });
    assert.equal(smsFailure.response.status, 502);
    assert.match(String(smsFailure.body.message), /SMS delivery failed/i);
    assert.equal(await RegistrationOtp.exists({ phone: smsFailurePhone }), null);

    const expiredPhone = "+15555550102";
    const expiredSend = await post("/otp/request", { phone: expiredPhone });
    assert.equal(expiredSend.response.status, 200);
    assert.equal(JSON.stringify(expiredSend.body).includes(deliveredCodes.get(expiredPhone)!), false);
    const rawChallenge = await RegistrationOtp.collection.findOne({ phone: expiredPhone });
    assert.equal(typeof rawChallenge?.otpHash, "string");
    assert.equal("otp" in (rawChallenge ?? {}), false);
    assert.notEqual(rawChallenge?.otpHash, deliveredCodes.get(expiredPhone));
    await RegistrationOtp.collection.updateOne(
      { phone: expiredPhone },
      { $set: { expiresAt: new Date(Date.now() - 1000) } },
    );
    const expiredVerify = await post("/otp/verify", { phone: expiredPhone, otp: deliveredCodes.get(expiredPhone) });
    assert.equal(expiredVerify.response.status, 410);
    assert.match(String(expiredVerify.body.message), /expired/i);

    const invalidPhone = "+15555550103";
    assert.equal((await post("/otp/request", { phone: invalidPhone })).response.status, 200);
    const validInvalidTestCode = deliveredCodes.get(invalidPhone)!;
    const wrongCode = validInvalidTestCode === "000000" ? "000001" : "000000";
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const invalid = await post("/otp/verify", { phone: invalidPhone, otp: wrongCode });
      assert.equal(invalid.response.status, attempt === 5 ? 429 : 400);
      assert.equal(JSON.stringify(invalid.body).includes(validInvalidTestCode), false);
    }

    const registeredPhone = "+15555550104";
    const firstSend = await post("/otp/request", { phone: registeredPhone });
    assert.equal(firstSend.response.status, 200);
    const cooldownResponse = await post("/otp/request", { phone: registeredPhone });
    assert.equal(cooldownResponse.response.status, 429);
    await RegistrationOtp.collection.updateOne(
      { phone: registeredPhone },
      { $set: { lastSentAt: new Date(Date.now() - 61_000) } },
    );
    const resend = await post("/otp/request", { phone: registeredPhone });
    assert.equal(resend.response.status, 200);

    const otp = deliveredCodes.get(registeredPhone)!;
    const verification = await post("/otp/verify", { phone: registeredPhone, otp });
    assert.equal(verification.response.status, 200);
    assert.equal(JSON.stringify(verification.body).includes(otp), false);
    assert.equal(typeof verification.body.verificationToken, "string");

    const registration = await post("/register", {
      name: "Verified Customer",
      password: "Passw0rd!",
      role: "customer",
      verificationToken: verification.body.verificationToken,
    });
    assert.equal(registration.response.status, 201);
    assert.equal((registration.body.user as { phone: string }).phone, registeredPhone);
    assert.equal(typeof registration.body.accessToken, "string");
    assert.equal(typeof registration.body.refreshToken, "string");
    assert.equal(JSON.stringify(registration.body).includes(otp), false);

    const reusedToken = await post("/register", {
      name: "Duplicate Customer",
      password: "Passw0rd!",
      role: "customer",
      verificationToken: verification.body.verificationToken,
    });
    assert.equal(reusedToken.response.status, 410);

    const duplicateNumber = await post("/otp/request", { phone: registeredPhone });
    assert.equal(duplicateNumber.response.status, 409);

    const mobileLogin = await post("/login", { phone: registeredPhone, password: "Passw0rd!" });
    assert.equal(mobileLogin.response.status, 200);
    assert.equal(typeof mobileLogin.body.accessToken, "string");
    const invalidMobileLogin = await post("/login", { phone: registeredPhone, password: "Incorrect1!" });
    assert.equal(invalidMobileLogin.response.status, 401);

    const legacyEmail = "legacy@example.com";
    await User.create({
      name: "Legacy User",
      email: legacyEmail,
      passwordHash: await bcrypt.hash("Passw0rd!", 12),
      phone: "+15555550105",
      phoneVerified: false,
      role: "customer",
    });
    const emailLogin = await post("/login", { email: legacyEmail, password: "Passw0rd!" });
    assert.equal(emailLogin.response.status, 200);

    const mechanicPhone = "+15555550107";
    assert.equal((await post("/otp/request", { phone: mechanicPhone })).response.status, 200);
    const mechanicOtp = deliveredCodes.get(mechanicPhone)!;
    const mechanicVerification = await post("/otp/verify", { phone: mechanicPhone, otp: mechanicOtp });
    assert.equal(mechanicVerification.response.status, 200);
    const mechanicRegistration = await post("/register", {
      name: "Verified Mechanic",
      password: "Passw0rd!",
      role: "mechanic",
      verificationToken: mechanicVerification.body.verificationToken,
    });
    assert.equal(mechanicRegistration.response.status, 201);
    const mechanicUserId = (mechanicRegistration.body.user as { id: string }).id;
    const mechanicProfile = await Mechanic.findOne({ user: mechanicUserId });
    assert.ok(mechanicProfile);
    const mechanicLogin = await post("/login", { phone: mechanicPhone, password: "Passw0rd!" });
    assert.equal(mechanicLogin.response.status, 200);

    const customerToken = String(mobileLogin.body.accessToken);
    const mechanicToken = String(mechanicLogin.body.accessToken);
    assert.equal((await authorizedRequest("/admin/dashboard", customerToken)).response.status, 403);
    assert.equal((await authorizedRequest("/mechanics/me", customerToken)).response.status, 403);
    const pendingProfile = await authorizedRequest("/mechanics/me", mechanicToken);
    assert.equal(pendingProfile.response.status, 200);
    assert.equal((pendingProfile.body.mechanic as { verificationStatus: string }).verificationStatus, "pending");
    assert.equal((await authorizedRequest("/mechanics/status", mechanicToken, "PUT", { availability: true })).response.status, 403);

    const customerId = (registration.body.user as { id: string }).id;
    const unassignedBooking = await Booking.create({
      code: "RAA-TEST-10001",
      customer: customerId,
      serviceType: "Towing",
      customerLocation: { type: "Point", coordinates: [77.6, 12.9], address: "Test location" },
      estimate: { basePrice: 799, distanceFee: 120, surgeFee: 0, discount: 0, total: 919 },
    });
    assert.equal(
      (await authorizedRequest(`/booking/${unassignedBooking._id}/status`, customerToken, "PUT", { status: "Accepted" })).response.status,
      403,
    );

    const adminPhone = "+15555550108";
    await User.create({
      name: "Integration Admin",
      email: "integration-admin@example.com",
      phone: adminPhone,
      phoneVerified: true,
      passwordHash: await bcrypt.hash("Passw0rd!", 12),
      role: "admin",
    });
    const adminLogin = await post("/login", { email: "integration-admin@example.com", password: "Passw0rd!" });
    assert.equal(adminLogin.response.status, 200);
    const adminToken = String(adminLogin.body.accessToken);
    assert.equal((await authorizedRequest("/admin/dashboard", adminToken)).response.status, 200);
    assert.equal((await authorizedRequest("/admin/verification-requests", adminToken)).response.status, 200);
    assert.equal(
      (await authorizedRequest(`/admin/verify-mechanic/${mechanicProfile?._id}`, adminToken, "PUT", {
        verificationStatus: "verified",
      })).response.status,
      200,
    );
    assert.equal(
      (await authorizedRequest("/mechanics/status", mechanicToken, "PUT", { availability: true })).response.status,
      200,
    );

    const mechanicRequests = await authorizedRequest("/booking/history", mechanicToken);
    const visibleRequest = (mechanicRequests.body.bookings as { _id: string; customer: Record<string, unknown> }[])
      .find((booking) => booking._id === String(unassignedBooking._id));
    assert.ok(visibleRequest);
    assert.deepEqual(visibleRequest.customer, { name: "Customer" });
    assert.equal((await authorizedRequest(`/booking/${unassignedBooking._id}`, mechanicToken)).response.status, 200);
    assert.equal((await authorizedRequest(`/booking/${unassignedBooking._id}/reject`, mechanicToken, "POST")).response.status, 200);
    const requestsAfterReject = await authorizedRequest("/booking/history", mechanicToken);
    assert.equal(
      (requestsAfterReject.body.bookings as { _id: string }[]).some((booking) => booking._id === String(unassignedBooking._id)),
      false,
    );

    const acceptedBooking = await Booking.create({
      code: "RAA-TEST-10002",
      customer: customerId,
      serviceType: "Towing",
      customerLocation: { type: "Point", coordinates: [77.6, 12.9], address: "Test location" },
      estimate: { basePrice: 799, distanceFee: 120, surgeFee: 0, discount: 0, total: 919 },
    });
    assert.equal(
      (await authorizedRequest(`/booking/${acceptedBooking._id}/status`, mechanicToken, "PUT", { status: "Accepted" })).response.status,
      200,
    );
    assert.equal(
      (await authorizedRequest(`/booking/${acceptedBooking._id}/status`, mechanicToken, "PUT", { status: "Repair Started" })).response.status,
      409,
    );

    await User.findByIdAndUpdate(customerId, { role: "mechanic" });
    assert.equal((await authorizedRequest("/admin/dashboard", customerToken)).response.status, 401);
    await User.findByIdAndUpdate(customerId, { role: "customer" });

    const adminRegistration = await post("/register", {
      name: "Unauthorized Admin",
      password: "Passw0rd!",
      role: "admin",
      verificationToken: "a".repeat(48),
    });
    assert.equal(adminRegistration.response.status, 400);

    const emailOnlyRegistration = await post("/register", {
      name: "Unverified User",
      email: "unverified@example.com",
      password: "Passw0rd!",
      phone: "+15555550106",
      role: "customer",
    });
    assert.equal(emailOnlyRegistration.response.status, 400);
  } finally {
    if (clearTestData) {
      await clearTestData();
    }
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server?.close((error) => error ? reject(error) : resolve());
      });
    }
    globalThis.fetch = originalFetch;
    await mongoose.disconnect();
  }
}

runAuthOtpTests().then(
  () => console.log("OTP integration tests passed."),
  (error: unknown) => {
    console.error("OTP integration tests failed:", error instanceof Error ? error.message : "Unknown error");
    process.exitCode = 1;
  },
);
