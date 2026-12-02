import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import { io as createClient, type Socket } from "socket.io-client";

const REQUIRED_TEST_DATABASE = "roadside-aaa-booking-test";
const TEST_COORDINATES: [number, number] = [77.6, 12.9];
const TEST_FINAL_AMOUNT = 1234.5;
const TEST_BOOKING_PHONE_FORMATTED = "+44 (20) 7946-0958";
const TEST_BOOKING_PHONE_NORMALIZED = "+442079460958";

type JsonRecord = Record<string, unknown>;

async function waitFor(condition: () => boolean, description: string, timeoutMs = 4000) {
  const startedAt = Date.now();
  while (!condition()) {
    if (Date.now() - startedAt > timeoutMs) {
      throw new Error(`Timed out waiting for ${description}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

function assertStatus(response: Response, expectedStatus: number, message: string) {
  assert.equal(response.status, expectedStatus, `${message}: ${response.status}`);
}

async function readJson(response: Response) {
  return await response.json() as JsonRecord;
}

function socketConnect(url: string, token: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = createClient(url, {
      auth: { token },
      transports: ["websocket"],
      reconnection: false,
    });
    const timeout = setTimeout(() => {
      socket.disconnect();
      reject(new Error("Timed out connecting integration-test socket"));
    }, 5000);
    socket.once("connect", () => {
      clearTimeout(timeout);
      resolve(socket);
    });
    socket.once("connect_error", (error) => {
      clearTimeout(timeout);
      socket.disconnect();
      reject(error);
    });
  });
}

async function runBookingWorkflowTests() {
  const testMongoUri = process.env.TEST_MONGO_URI;
  if (!testMongoUri) {
    throw new Error(
      `Set TEST_MONGO_URI to a dedicated ${REQUIRED_TEST_DATABASE} database before running this suite.`,
    );
  }
  const parsedUri = new URL(testMongoUri);
  const databaseName = decodeURIComponent(parsedUri.pathname.replace(/^\/+/, ""));
  if (databaseName !== REQUIRED_TEST_DATABASE) {
    throw new Error(`TEST_MONGO_URI must target the dedicated ${REQUIRED_TEST_DATABASE} database.`);
  }

  process.env.NODE_ENV = "test";
  process.env.MONGO_URI = testMongoUri;

  const { connectDatabase } = await import("../config/db.js");
  const { app } = await import("../app.js");
  const { Booking } = await import("../models/Booking.js");
  const { Invoice } = await import("../models/Invoice.js");
  const { Location } = await import("../models/Location.js");
  const { Mechanic } = await import("../models/Mechanic.js");
  const { Notification } = await import("../models/Notification.js");
  const { User } = await import("../models/User.js");
  const { initSocket } = await import("../socket.js");
  const { signAccessToken } = await import("../utils/jwt.js");

  const userIds: mongoose.Types.ObjectId[] = [];
  const mechanicIds: mongoose.Types.ObjectId[] = [];
  const sockets: Socket[] = [];
  let server: http.Server | undefined;
  let ioServer: ReturnType<typeof initSocket> | undefined;
  let isConnected = false;

  try {
    await connectDatabase();
    isConnected = true;

    const uniqueSuffix = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    const createUser = async (label: string, role: "customer" | "mechanic" | "admin") => {
      const user = await User.create({
        name: `Booking test ${label}`,
        phone: `+1555${uniqueSuffix.slice(-6)}${userIds.length}`,
        passwordHash: "integration-test-only",
        role,
        phoneVerified: false,
      });
      userIds.push(user._id);
      return user;
    };
    const customer = await createUser("customer", "customer");
    const otherCustomer = await createUser("other-customer", "customer");
    const mechanicUserA = await createUser("mechanic-a", "mechanic");
    const mechanicUserB = await createUser("mechanic-b", "mechanic");
    const offlineMechanicUser = await createUser("offline-mechanic", "mechanic");
    const admin = await createUser("admin", "admin");

    const createMechanic = async (user: typeof mechanicUserA, availability: boolean) => {
      const mechanic = await Mechanic.create({
        user: user._id,
        businessName: `Booking test ${user.name}`,
        serviceCategories: ["Other"],
        verificationStatus: "verified",
        availability,
        currentLocation: {
          type: "Point",
          coordinates: TEST_COORDINATES,
          updatedAt: new Date(),
        },
      });
      mechanicIds.push(mechanic._id);
      return mechanic;
    };
    const mechanicA = await createMechanic(mechanicUserA, true);
    const mechanicB = await createMechanic(mechanicUserB, true);
    const offlineMechanic = await createMechanic(offlineMechanicUser, false);

    const customerToken = signAccessToken({ id: String(customer._id), role: "customer" });
    const otherCustomerToken = signAccessToken({ id: String(otherCustomer._id), role: "customer" });
    const mechanicTokenA = signAccessToken({ id: String(mechanicUserA._id), role: "mechanic" });
    const mechanicTokenB = signAccessToken({ id: String(mechanicUserB._id), role: "mechanic" });
    const offlineMechanicToken = signAccessToken({ id: String(offlineMechanicUser._id), role: "mechanic" });
    const adminToken = signAccessToken({ id: String(admin._id), role: "admin" });

    const testServer = http.createServer(app);
    server = testServer;
    ioServer = initSocket(testServer);
    await new Promise<void>((resolve, reject) => {
      testServer.once("error", reject);
      testServer.listen(0, "127.0.0.1", resolve);
    });
    const address = testServer.address();
    assert.ok(address && typeof address !== "string");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const apiRequest = (
      path: string,
      token: string,
      method = "GET",
      body?: JsonRecord,
    ) => fetch(`${baseUrl}/api${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const mechanicSocketA = await socketConnect(baseUrl, mechanicTokenA);
    const mechanicSocketB = await socketConnect(baseUrl, mechanicTokenB);
    const offlineSocket = await socketConnect(baseUrl, offlineMechanicToken);
    const customerSocket = await socketConnect(baseUrl, customerToken);
    const otherCustomerSocket = await socketConnect(baseUrl, otherCustomerToken);
    sockets.push(mechanicSocketA, mechanicSocketB, offlineSocket, customerSocket, otherCustomerSocket);

    const receivedA: JsonRecord[] = [];
    const receivedB: JsonRecord[] = [];
    const receivedOffline: JsonRecord[] = [];
    const customerStatusEvents: JsonRecord[] = [];
    const otherCustomerStatusEvents: JsonRecord[] = [];
    const customerLocationEvents: JsonRecord[] = [];
    const otherCustomerLocationEvents: JsonRecord[] = [];
    mechanicSocketA.on("new_booking", (event: JsonRecord) => receivedA.push(event));
    mechanicSocketB.on("new_booking", (event: JsonRecord) => receivedB.push(event));
    offlineSocket.on("new_booking", (event: JsonRecord) => receivedOffline.push(event));
    customerSocket.on("status_update", (event: JsonRecord) => customerStatusEvents.push(event));
    otherCustomerSocket.on("status_update", (event: JsonRecord) => otherCustomerStatusEvents.push(event));
    customerSocket.on("mechanic_location", (event: JsonRecord) => customerLocationEvents.push(event));
    otherCustomerSocket.on("mechanic_location", (event: JsonRecord) => otherCustomerLocationEvents.push(event));

    const createBookingResponse = await apiRequest("/booking", customerToken, "POST", {
      vehicleType: "car",
      vehicleName: "Integration Test Vehicle",
      registrationNumber: `TEST${uniqueSuffix.slice(-8)}`,
      problemCategory: "Other",
      faultDescription: "Integration test fault description",
      customerPhone: TEST_BOOKING_PHONE_FORMATTED,
      customerLocation: {
        address: "Booking workflow test location",
        coordinates: [TEST_COORDINATES[0] + 0.001, TEST_COORDINATES[1]],
      },
    });
    assertStatus(createBookingResponse, 201, "Customer booking creation");
    const createdData = await readJson(createBookingResponse);
    const booking = createdData.booking as JsonRecord;
    const bookingId = String(booking._id);
    assert.ok(bookingId);
    assert.equal("estimate" in booking, false, "Customer booking response must not expose an estimate");
    assert.equal("approximateAmount" in booking, false, "Customer booking response must not expose an approximate amount");

    await waitFor(
      () => receivedA.length > 0 && receivedB.length > 0,
      "new-booking notifications to online mechanics",
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.equal(receivedOffline.length, 0, "Offline mechanics must not receive new-booking notifications");
    assert.equal((receivedA[0].booking as JsonRecord)._id, bookingId);
    assert.deepEqual(Object.keys(receivedA[0].booking as JsonRecord), ["_id"], "Order notification must not disclose booking details");

    const availableResponseA = await apiRequest("/booking/history", mechanicTokenA);
    assertStatus(availableResponseA, 200, "Online mechanic order list");
    const availableDataA = await readJson(availableResponseA);
    const availableBookings = availableDataA.bookings as JsonRecord[];
    const availableOrder = availableBookings.find((item) => String(item._id) === bookingId);
    assert.ok(availableOrder, "Online mechanic should see the available booking");
    assert.equal(typeof availableOrder.approximateAmount, "number", "Mechanic sees backend-calculated approximate amount before acceptance");
    assert.equal(typeof availableOrder.approximateDistanceKm, "number");
    assert.equal("estimate" in availableOrder, false, "Only the pre-acceptance mechanic offer may contain the approximate quote");
    assert.equal("customerPhone" in availableOrder, false, "Customer contact details are withheld until acceptance");

    const offlineOrdersResponse = await apiRequest("/booking/history", offlineMechanicToken);
    assertStatus(offlineOrdersResponse, 200, "Offline mechanic order list");
    const offlineOrders = (await readJson(offlineOrdersResponse)).bookings as JsonRecord[];
    assert.equal(offlineOrders.some((item) => String(item._id) === bookingId), false, "Offline mechanics must not see new available orders");

    const customerBookingResponse = await apiRequest(`/booking/${bookingId}`, customerToken);
    assertStatus(customerBookingResponse, 200, "Customer booking retrieval");
    const customerBookingData = await readJson(customerBookingResponse);
    const customerBooking = customerBookingData.booking as JsonRecord;
    assert.equal("estimate" in customerBooking, false);
    assert.equal("approximateAmount" in customerBooking, false);

    const customerEarningsResponse = await apiRequest("/mechanics/earnings", customerToken);
    assertStatus(customerEarningsResponse, 403, "Customer access to mechanic earnings");
    const otherCustomerBookingResponse = await apiRequest(`/booking/${bookingId}`, otherCustomerToken);
    assertStatus(otherCustomerBookingResponse, 403, "Cross-customer booking access");

    const acceptRequest = (token: string) => apiRequest(
      `/booking/${bookingId}/status`,
      token,
      "PUT",
      { status: "Mechanic accepted" },
    );
    const acceptanceResponses = await Promise.all([
      acceptRequest(mechanicTokenA),
      acceptRequest(mechanicTokenB),
    ]);
    assert.deepEqual(
      acceptanceResponses.map((response) => response.status).sort(),
      [200, 409],
      "Exactly one mechanic must win the atomic acceptance race",
    );
    const winnerIsA = acceptanceResponses[0].status === 200;
    const winningMechanic = winnerIsA ? mechanicA : mechanicB;
    const winningToken = winnerIsA ? mechanicTokenA : mechanicTokenB;
    const losingMechanicToken = winnerIsA ? mechanicTokenB : mechanicTokenA;
    const losingSocket = winnerIsA ? mechanicSocketB : mechanicSocketA;
    const winningAcceptance = await readJson(acceptanceResponses[winnerIsA ? 0 : 1]);
    const acceptedBooking = winningAcceptance.booking as JsonRecord;
    assert.equal("estimate" in acceptedBooking, false, "Approximate quote is removed after acceptance");
    assert.equal("approximateAmount" in acceptedBooking, false);

    const assignedOrdersResponse = await apiRequest("/booking/history", winningToken);
    assertStatus(assignedOrdersResponse, 200, "Assigned mechanic orders");
    const assignedOrders = (await readJson(assignedOrdersResponse)).bookings as JsonRecord[];
    const assignedOrder = assignedOrders.find((item) => String(item._id) === bookingId);
    assert.ok(assignedOrder);
    assert.equal("estimate" in assignedOrder, false);
    assert.equal("approximateAmount" in assignedOrder, false, "Approximate amount is no longer shown after acceptance");

    await waitFor(
      () => customerStatusEvents.some((event) => {
        const statusBooking = event.booking as JsonRecord | undefined;
        return statusBooking?.status === "Mechanic accepted";
      }),
      "customer's mechanic-accepted status update",
    );
    assert.equal(
      customerStatusEvents.some((event) => "finalServiceAmount" in (event.booking as JsonRecord)),
      false,
      "Customer socket events must not expose service amounts",
    );
    assert.equal(otherCustomerStatusEvents.length, 0, "Unrelated customers must not receive booking status events");

    const losingMechanicBookingResponse = await apiRequest(`/booking/${bookingId}`, losingMechanicToken);
    assertStatus(losingMechanicBookingResponse, 403, "Unassigned mechanic access to an accepted booking");
    const adminBookingResponse = await apiRequest(`/booking/${bookingId}`, adminToken);
    assertStatus(adminBookingResponse, 200, "Admin access to booking details");

    let unauthorizedRoomJoins = 0;
    losingSocket.on("joined_booking", () => { unauthorizedRoomJoins += 1; });
    otherCustomerSocket.on("joined_booking", () => { unauthorizedRoomJoins += 1; });
    losingSocket.emit("join_booking", bookingId);
    otherCustomerSocket.emit("join_booking", bookingId);
    await new Promise((resolve) => setTimeout(resolve, 250));
    assert.equal(unauthorizedRoomJoins, 0, "Unassigned mechanics and unrelated customers cannot join a booking room");

    const winnerSocket = winnerIsA ? mechanicSocketA : mechanicSocketB;
    let authorizedRoomJoined = false;
    winnerSocket.on("joined_booking", (event: JsonRecord) => {
      if (event.bookingId === bookingId) authorizedRoomJoined = true;
    });
    customerSocket.emit("join_booking", bookingId);
    winnerSocket.emit("join_booking", bookingId);
    await waitFor(() => authorizedRoomJoined, "assigned mechanic booking-room authorization");

    const unauthorizedLocationResponse = await apiRequest(
      "/mechanics/location",
      losingMechanicToken,
      "PUT",
      { coordinates: [TEST_COORDINATES[0] + 0.002, TEST_COORDINATES[1]] },
    );
    assertStatus(unauthorizedLocationResponse, 200, "Unassigned mechanic's own location update");
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.equal(customerLocationEvents.length, 0, "Unassigned mechanic location must not be sent to this customer");
    assert.equal(otherCustomerLocationEvents.length, 0, "Unrelated customers must not receive mechanic location");

    const assignedLocation = [TEST_COORDINATES[0] + 0.003, TEST_COORDINATES[1]];
    const assignedLocationResponse = await apiRequest(
      "/mechanics/location",
      winningToken,
      "PUT",
      { coordinates: assignedLocation, address: "Integration test en route location" },
    );
    assertStatus(assignedLocationResponse, 200, "Assigned mechanic location update");
    await waitFor(() => customerLocationEvents.length > 0, "authorized mechanic-location event");
    assert.deepEqual(customerLocationEvents[0].coordinates, assignedLocation);
    assert.equal(otherCustomerLocationEvents.length, 0, "Location updates remain private to the assigned customer");

    for (const status of ["Mechanic travelling", "Mechanic arrived", "Work in progress"]) {
      const statusResponse = await apiRequest(
        `/booking/${bookingId}/status`,
        winningToken,
        "PUT",
        { status },
      );
      assertStatus(statusResponse, 200, `Mechanic transition to ${status}`);
    }

    const missingFinalAmountResponse = await apiRequest(
      `/booking/${bookingId}/status`,
      winningToken,
      "PUT",
      { status: "Work completed" },
    );
    assertStatus(missingFinalAmountResponse, 400, "Completion without a final service amount");

    const completeResponse = await apiRequest(
      `/booking/${bookingId}/status`,
      winningToken,
      "PUT",
      { status: "Work completed", finalServiceAmount: TEST_FINAL_AMOUNT },
    );
    assertStatus(completeResponse, 200, "Completion with final service amount");
    const completedData = await readJson(completeResponse);
    const completedBooking = completedData.booking as JsonRecord;
    assert.equal(completedBooking.status, "Booking completed");
    assert.equal(completedBooking.finalServiceAmount, TEST_FINAL_AMOUNT);
    assert.equal("estimate" in completedBooking, false, "Approximate estimates are not returned after acceptance");
    await waitFor(
      () => customerStatusEvents.some((event) => {
        const statusBooking = event.booking as JsonRecord | undefined;
        return statusBooking?.status === "Booking completed";
      }),
      "customer completion status",
    );
    assert.equal(
      customerStatusEvents.some((event) => "finalServiceAmount" in (event.booking as JsonRecord)),
      false,
      "Customer status events must not expose the final amount",
    );

    const earningsResponse = await apiRequest("/mechanics/earnings", winningToken);
    assertStatus(earningsResponse, 200, "Mechanic earnings query");
    const earningsData = await readJson(earningsResponse);
    const earnings = earningsData.earnings as JsonRecord;
    assert.equal(earnings.totalEarnings, TEST_FINAL_AMOUNT, "Earnings use the final service amount without commission");
    assert.equal(earnings.completedJobs, 1);
    const jobs = earnings.jobs as JsonRecord[];
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].earnings, TEST_FINAL_AMOUNT);
    assert.equal(jobs[0].paymentStatus, "pending");

    const storedBooking = await Booking.findById(bookingId);
    assert.equal(storedBooking?.finalServiceAmount, TEST_FINAL_AMOUNT);
    assert.equal(storedBooking?.customerPhone, TEST_BOOKING_PHONE_NORMALIZED);
    assert.notEqual(storedBooking?.customerPhone, customer.phone);
    assert.deepEqual(
      storedBooking?.statusHistory.slice(-2).map((entry) => entry.status),
      ["Work completed", "Booking completed"],
    );
    const storedMechanic = await Mechanic.findById(winningMechanic._id);
    assert.equal(storedMechanic?.totalEarnings, TEST_FINAL_AMOUNT);
    assert.equal(storedMechanic?.completedJobs, 1);
    const invoice = await Invoice.findOne({ booking: bookingId });
    assert.equal(invoice?.total, TEST_FINAL_AMOUNT);
    assert.equal(invoice?.paymentStatus, "pending", "Recording a final amount must not charge the customer");

    const customerAfterCompletionResponse = await apiRequest(`/booking/${bookingId}`, customerToken);
    assertStatus(customerAfterCompletionResponse, 200, "Customer completed-booking retrieval");
    const customerAfterCompletion = (await readJson(customerAfterCompletionResponse)).booking as JsonRecord;
    assert.equal("finalServiceAmount" in customerAfterCompletion, false);
    assert.equal("estimate" in customerAfterCompletion, false);

    const completedLocationEventCount = customerLocationEvents.length;
    const postCompletionLocationResponse = await apiRequest(
      "/mechanics/location",
      winningToken,
      "PUT",
      { coordinates: [TEST_COORDINATES[0] + 0.004, TEST_COORDINATES[1]] },
    );
    assertStatus(postCompletionLocationResponse, 200, "Mechanic location update after completion");
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.equal(customerLocationEvents.length, completedLocationEventCount, "Location sharing stops after completion");

    console.log("Booking workflow integration tests passed: notifications, duplicate acceptance, role separation, tracking privacy, and final earnings.");
  } finally {
    for (const socket of sockets) socket.disconnect();
    if (ioServer) ioServer.close();
    const startedServer = server;
    if (startedServer?.listening) {
      await new Promise<void>((resolve, reject) => {
        startedServer.close((error) => error ? reject(error) : resolve());
      });
    }
    if (isConnected) {
      await Promise.all([
        Invoice.deleteMany({ mechanic: { $in: mechanicIds } }),
        Notification.deleteMany({ user: { $in: userIds } }),
        Location.deleteMany({ user: { $in: userIds } }),
        Booking.deleteMany({ customer: { $in: userIds } }),
        Mechanic.deleteMany({ _id: { $in: mechanicIds } }),
        User.deleteMany({ _id: { $in: userIds } }),
      ]);
    }
    await mongoose.disconnect();
  }
}

runBookingWorkflowTests().catch((error: unknown) => {
  console.error("Booking workflow integration tests failed:", error);
  process.exitCode = 1;
});
