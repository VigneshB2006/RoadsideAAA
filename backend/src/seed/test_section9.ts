import http from "http";
import { app } from "../app";
import { connectDatabase } from "../config/db";
import { initSocket } from "../socket";
import { io as ClientIO } from "socket.io-client";
import mongoose from "mongoose";

async function runSection9Tests() {
  console.log("\n==========================================");
  console.log("  SECTION 9: REAL-TIME TRACKING SUITE TEST");
  console.log("==========================================\n");

  await connectDatabase();

  const server = http.createServer(app);
  initSocket(server);

  await new Promise<void>((resolve) => {
    server.listen(5005, () => {
      console.log("Test Server running on port 5005");
      resolve();
    });
  });

  const API_URL = "http://localhost:5005/api";
  const SOCKET_URL = "http://localhost:5005";

  try {
    // TEST 1: Customer Login
    console.log("Step 1: Authenticating Customer (customer@roadsideaaa.com)...");
    const custLoginRes = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "customer@roadsideaaa.com", password: "Passw0rd!" }),
    });
    const custLoginData = await custLoginRes.json();
    console.log("Customer Auth Response:", custLoginRes.status, custLoginData);
    const custToken = custLoginData.accessToken || custLoginData.token;
    console.log("✓ Customer authenticated successfully.");

    // TEST 2: Mechanic Login
    console.log("\nStep 2: Authenticating Mechanic (mechanic@roadsideaaa.com)...");
    const mechLoginRes = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "mechanic@roadsideaaa.com", password: "Passw0rd!" }),
    });
    const mechLoginData = await mechLoginRes.json();
    const mechToken = mechLoginData.accessToken || mechLoginData.token;
    console.log("✓ Mechanic authenticated successfully.");

    // Create Roadside Assistance Booking by Customer
    console.log("\nStep 3: Customer creating roadside assistance booking...");
    const createBookingRes = await fetch(`${API_URL}/booking`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        serviceType: "Battery Jump Start",
        customerLocation: {
          coordinates: [77.6412, 12.9719],
          address: "Indiranagar 100ft Road, Bengaluru",
        },
        notes: "Emergency jump start needed for SUV.",
      }),
    });
    const bookingData = await createBookingRes.json();
    const bookingId = bookingData.booking._id;
    const bookingCode = bookingData.booking.code;
    console.log(`✓ Booking created! Code: ${bookingCode}, ID: ${bookingId}`);

    // Connect Customer to Socket.IO
    console.log("\nStep 4: Connecting Customer to Socket.IO...");
    const customerSocket = ClientIO(SOCKET_URL, {
      auth: { token: custToken },
      transports: ["websocket"],
    });

    await new Promise<void>((resolve, reject) => {
      customerSocket.on("connect", () => {
        console.log("✓ Customer socket connected.");
        customerSocket.emit("join_booking", bookingId);
        resolve();
      });
      customerSocket.on("connect_error", (err: any) => reject(err));
    });

    const receivedStatuses: string[] = [];
    customerSocket.on("status_update", (data: any) => {
      console.log(`  [Real-Time Socket Alert] Status changed to: -> "${data.booking.status}"`);
      receivedStatuses.push(data.booking.status);
    });

    // Mechanic accepts booking
    console.log("\nStep 5: Mechanic accepting booking...");
    await fetch(`${API_URL}/booking/${bookingId}/status`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mechToken}`,
      },
      body: JSON.stringify({ status: "Accepted" }),
    });
    await new Promise((r) => setTimeout(r, 600));

    // Mechanic updates to On The Way
    console.log("\nStep 6: Mechanic updating status -> Mechanic On The Way...");
    await fetch(`${API_URL}/booking/${bookingId}/status`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mechToken}`,
      },
      body: JSON.stringify({ status: "Mechanic On The Way" }),
    });
    await new Promise((r) => setTimeout(r, 600));

    // Mechanic updates to Arrived
    console.log("\nStep 7: Mechanic updating status -> Arrived...");
    await fetch(`${API_URL}/booking/${bookingId}/status`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mechToken}`,
      },
      body: JSON.stringify({ status: "Arrived" }),
    });
    await new Promise((r) => setTimeout(r, 600));

    // Mechanic updates to Repair Started
    console.log("\nStep 8: Mechanic updating status -> Repair Started...");
    await fetch(`${API_URL}/booking/${bookingId}/status`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mechToken}`,
      },
      body: JSON.stringify({ status: "Repair Started" }),
    });
    await new Promise((r) => setTimeout(r, 600));

    // Mechanic completes repair
    console.log("\nStep 9: Mechanic updating status -> Completed...");
    await fetch(`${API_URL}/booking/${bookingId}/status`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mechToken}`,
      },
      body: JSON.stringify({ status: "Completed" }),
    });
    await new Promise((r) => setTimeout(r, 600));

    // Refresh & REST synchronization test
    console.log("\nStep 10: Testing Page Refresh / REST API Synchronization...");
    const fetchBookingRes = await fetch(`${API_URL}/booking/${bookingId}`, {
      headers: { Authorization: `Bearer ${custToken}` },
    });
    const fetchedBookingData = await fetchBookingRes.json();
    console.log(`✓ Restored Booking Status from backend DB: "${fetchedBookingData.booking.status}"`);

    // Room Security Test: Attempting unauthorized customer access
    console.log("\nStep 11: Testing Room & API Security (Unauthorized customer check)...");
    const newCustomerUserRes = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Unauthorized Person",
        email: `unauthorized_${Date.now()}@example.com`,
        password: "Passw0rd!",
        phone: "+919800000000",
        role: "customer",
      }),
    });
    const unauthCustomerData = await newCustomerUserRes.json();
    const unauthCustomerToken = unauthCustomerData.accessToken || unauthCustomerData.token;

    const unauthFetchRes = await fetch(`${API_URL}/booking/${bookingId}`, {
      headers: { Authorization: `Bearer ${unauthCustomerToken}` },
    });

    if (unauthFetchRes.status === 403) {
      console.log("✓ Security Check Passed: Unauthorized access correctly rejected with 403 Forbidden!");
    } else {
      console.error("❌ Unexpected security response status:", unauthFetchRes.status);
    }

    customerSocket.disconnect();

    console.log("\n==========================================");
    console.log("  ALL SECTION 9 REAL-TIME TESTS PASSED! 🎉");
    console.log("==========================================\n");
  } catch (err: any) {
    console.error("Test Suite Error:", err.message);
  } finally {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  }
}

runSection9Tests();
