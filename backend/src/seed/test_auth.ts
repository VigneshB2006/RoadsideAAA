import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";

async function runAuthTests() {
  const testMongoUri = process.env.TEST_MONGO_URI;
  if (!testMongoUri) {
    throw new Error("Set TEST_MONGO_URI to a dedicated roadside-aaa-auth-test database before running this test.");
  }
  if (new URL(testMongoUri).pathname.replace(/^\//, "") !== "roadside-aaa-auth-test") {
    throw new Error("TEST_MONGO_URI must use the dedicated roadside-aaa-auth-test database.");
  }

  Object.assign(process.env, {
    NODE_ENV: "test",
    MONGO_URI: testMongoUri,
    CLIENT_ORIGIN: "http://127.0.0.1:3000",
    AUTH_RATE_LIMIT_MAX: "100",
  });

  const [{ app }, { connectDatabase }, { User }, { Mechanic }, bcrypt] = await Promise.all([
    import("../app.js"),
    import("../config/db.js"),
    import("../models/User.js"),
    import("../models/Mechanic.js"),
    import("bcryptjs"),
  ]);
  let server: ReturnType<typeof createServer> | undefined;

  try {
    await connectDatabase();
    await Promise.all([User.deleteMany({}), Mechanic.deleteMany({})]);

    const adminPassword = await bcrypt.hash("Passw0rd!", 12);
    await User.create({
      name: "Admin Operator",
      email: "admin@roadsideaaa.com",
      phone: "+910000000001",
      passwordHash: adminPassword,
      role: "admin",
    });

    server = createServer(app);
    await new Promise<void>((resolve, reject) => {
      server?.once("error", reject);
      server?.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address() as AddressInfo;
    const apiRoot = `http://127.0.0.1:${address.port}/api`;
    const authRoot = `${apiRoot}/auth`;

    async function post(path: string, value: Record<string, unknown>) {
      const response = await fetch(`${authRoot}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      return { response, body: await response.json() as Record<string, unknown> };
    }

    async function authorizedGet(path: string, token: string) {
      return fetch(`${apiRoot}${path}`, { headers: { Authorization: `Bearer ${token}` } });
    }

    const customerRegistration = await post("/register", {
      name: "Test Customer",
      phone: "+15550000002",
      password: "CustomerPassw0rd!",
      role: "customer",
    });
    assert.equal(customerRegistration.response.status, 201);
    const customerUser = customerRegistration.body.user as { id: string; role: string; phone: string };
    assert.equal(customerUser.role, "customer");
    assert.equal(customerUser.phone, "+15550000002");
    assert.equal(typeof customerRegistration.body.accessToken, "string");
    assert.equal(typeof customerRegistration.body.refreshToken, "string");

    const customerRecord = await User.findById(customerUser.id).select("+passwordHash");
    assert.ok(customerRecord);
    assert.notEqual(customerRecord.passwordHash, "CustomerPassw0rd!");
    assert.equal(await bcrypt.compare("CustomerPassw0rd!", customerRecord.passwordHash), true);

    const mechanicRegistration = await post("/register", {
      name: "Test Mechanic",
      phone: "+15550000003",
      password: "MechanicPassw0rd!",
      role: "mechanic",
    });
    assert.equal(mechanicRegistration.response.status, 201);
    const mechanicUser = mechanicRegistration.body.user as { id: string; role: string; phone: string };
    assert.equal(mechanicUser.role, "mechanic");
    assert.ok(await Mechanic.exists({ user: mechanicUser.id }));

    assert.equal((await post("/register", {
      name: "Duplicate Customer",
      phone: customerUser.phone,
      password: "AnotherPassw0rd!",
      role: "customer",
    })).response.status, 409);
    assert.equal((await post("/register", {
      name: "Duplicate Existing Admin",
      phone: "+910000000001",
      password: "AnotherPassw0rd!",
      role: "customer",
    })).response.status, 409);

    assert.equal((await post("/register", {
      name: "Public Admin",
      phone: "+15550000004",
      password: "AdminPassw0rd!",
      role: "admin",
    })).response.status, 400);

    const noPhoneLogin = await post("/login", { email: "admin@example.com", password: "AdminPassw0rd!" });
    assert.equal(noPhoneLogin.response.status, 400);

    const customerLogin = await post("/login", { phone: customerUser.phone, password: "CustomerPassw0rd!" });
    const mechanicLogin = await post("/login", { phone: mechanicUser.phone, password: "MechanicPassw0rd!" });
    const adminLogin = await post("/login", { phone: "+910000000001", password: "Passw0rd!" });
    assert.equal(customerLogin.response.status, 200);
    assert.equal(mechanicLogin.response.status, 200);
    assert.equal(adminLogin.response.status, 200);

    const customerToken = String(customerLogin.body.accessToken);
    const mechanicToken = String(mechanicLogin.body.accessToken);
    const adminToken = String(adminLogin.body.accessToken);
    const refreshedSession = await post("/refresh", { refreshToken: customerLogin.body.refreshToken });
    assert.equal(refreshedSession.response.status, 200);
    assert.equal(typeof refreshedSession.body.accessToken, "string");
    assert.equal(typeof refreshedSession.body.refreshToken, "string");
    assert.equal((await authorizedGet("/admin/dashboard", customerToken)).status, 403);
    assert.equal((await authorizedGet("/admin/dashboard", mechanicToken)).status, 403);
    assert.equal((await authorizedGet("/admin/dashboard", adminToken)).status, 200);
    assert.equal((await authorizedGet("/mechanics/me", customerToken)).status, 403);
    assert.equal((await authorizedGet("/mechanics/me", mechanicToken)).status, 200);

    assert.equal((await fetch(`${authRoot}/otp/request`, { method: "POST" })).status, 404);
    assert.equal((await fetch(`${authRoot}/otp/verify`, { method: "POST" })).status, 404);

    console.log("Direct mobile/password auth tests passed.");
  } finally {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => server?.close((error) => error ? reject(error) : resolve()));
    }
    await Promise.all([User.deleteMany({}), Mechanic.deleteMany({})]);
    await mongoose.disconnect();
  }
}

runAuthTests().catch((error: unknown) => {
  console.error("Auth integration tests failed:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
});
