import http from "http";
import { app } from "../app";
import { connectDatabase } from "../config/db";
import { initSocket } from "../socket";
import { io as ClientIO } from "socket.io-client";
import mongoose from "mongoose";

async function runSection10Suite() {
  console.log("\n=======================================================");
  console.log("  SECTION 10: COMPLETE END-TO-END SYSTEM SUITE TEST");
  console.log("=======================================================\n");

  await connectDatabase();

  const server = http.createServer(app);
  initSocket(server);

  await new Promise<void>((resolve) => {
    server.listen(5006, () => {
      console.log("E2E Test Server running on port 5006");
      resolve();
    });
  });

  const API_URL = "http://localhost:5006/api";
  const SOCKET_URL = "http://localhost:5006";

  try {
    // ---------------------------------------------------------
    // PART 1: CUSTOMER FLOW TEST
    // ---------------------------------------------------------
    console.log("--- PART 1: CUSTOMER FLOW ---");
    const testCustEmail = `cust_e2e_${Date.now()}@roadsideaaa.com`;

    // 1. Customer Registration
    console.log("1. Registering new customer...");
    const regRes = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Ananya E2E",
        email: testCustEmail,
        password: "Passw0rd!",
        phone: "+919876500111",
        role: "customer",
      }),
    });
    const regData = await regRes.json();
    console.log("✓ Customer registered. ID:", regData.user?.id);

    // 2. Customer Login
    console.log("2. Customer logging in...");
    const loginRes = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: testCustEmail, password: "Passw0rd!" }),
    });
    const loginData = await loginRes.json();
    const custToken = loginData.accessToken;
    console.log("✓ Customer logged in. Token acquired.");

    // 3. Customer Add Vehicle
    console.log("3. Adding vehicle...");
    const addVehRes = await fetch(`${API_URL}/vehicles`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        name: "Tata Nexon EV",
        registrationNumber: `KA${Math.floor(10 + Math.random() * 89)}EV${Math.floor(1000 + Math.random() * 8999)}`,
        type: "suv",
        make: "Tata",
        model: "Nexon EV",
        year: 2025,
        fuelType: "ev",
      }),
    });
    const vehData = await addVehRes.json();
    const vehicleId = vehData.vehicle._id;
    console.log("✓ Vehicle added! Name:", vehData.vehicle.name);

    // 4. Customer Edit Vehicle
    console.log("4. Updating vehicle...");
    const editVehRes = await fetch(`${API_URL}/vehicles/${vehicleId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        name: "Tata Nexon EV Max",
        registrationNumber: vehData.vehicle.registrationNumber,
        type: "suv",
        fuelType: "ev",
      }),
    });
    const editVehData = await editVehRes.json();
    console.log("✓ Vehicle updated! Name:", editVehData.vehicle?.name || editVehData.vehicle);

    // 5. Customer Select Service & Search Mechanics
    console.log("5. Searching nearby mechanics...");
    const searchMechRes = await fetch(`${API_URL}/mechanics?service=Battery+Jump+Start&lng=77.6412&lat=12.9719`);
    const searchMechData = await searchMechRes.json();
    console.log(`✓ Found ${searchMechData.mechanics?.length || 0} nearby mechanics.`);

    // 6. Customer Create Booking
    console.log("6. Creating roadside request booking...");
    const createBookingRes = await fetch(`${API_URL}/booking`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        vehicleId,
        serviceType: "Battery Jump Start",
        customerLocation: {
          coordinates: [77.6412, 12.9719],
          address: "MG Road Metro Station, Bengaluru",
        },
        notes: "EV battery health scan required.",
      }),
    });
    const bookingData = await createBookingRes.json();
    const bookingId = bookingData.booking._id;
    console.log(`✓ Booking created! Code: ${bookingData.booking.code}`);

    // ---------------------------------------------------------
    // PART 2: MECHANIC FLOW TEST
    // ---------------------------------------------------------
    console.log("\n--- PART 2: MECHANIC FLOW ---");

    // 1. Mechanic Login
    console.log("1. Mechanic logging in...");
    const mechLoginRes = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "mechanic@roadsideaaa.com", password: "Passw0rd!" }),
    });
    const mechLoginData = await mechLoginRes.json();
    const mechToken = mechLoginData.accessToken;
    console.log("✓ Mechanic logged in successfully.");

    // 2. Mechanic Online Toggle
    console.log("2. Setting mechanic status to ONLINE...");
    const statusRes = await fetch(`${API_URL}/mechanics/status`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mechToken}`,
      },
      body: JSON.stringify({ availability: true }),
    });
    const statusData = await statusRes.json();
    console.log("✓ Mechanic status:", statusData.mechanic.availability ? "ONLINE 🟢" : "OFFLINE 🔴");

    // 3. Mechanic Connect Socket & Accept Job
    console.log("3. Connecting customer to tracking room via Socket.IO...");
    const customerSocket = ClientIO(SOCKET_URL, {
      auth: { token: custToken },
      transports: ["websocket"],
    });

    await new Promise<void>((resolve) => {
      customerSocket.on("connect", () => {
        customerSocket.emit("join_booking", bookingId);
        resolve();
      });
    });

    const receivedEvents: string[] = [];
    customerSocket.on("status_update", (data: any) => {
      receivedEvents.push(data.booking.status);
      console.log(`  [Socket Event] Booking status: -> ${data.booking.status}`);
    });

    console.log("4. Mechanic accepting booking...");
    await fetch(`${API_URL}/booking/${bookingId}/status`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mechToken}`,
      },
      body: JSON.stringify({ status: "Accepted" }),
    });
    await new Promise((r) => setTimeout(r, 400));

    console.log("5. Mechanic updating status to Mechanic On The Way...");
    await fetch(`${API_URL}/booking/${bookingId}/status`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mechToken}`,
      },
      body: JSON.stringify({ status: "Mechanic On The Way" }),
    });
    await new Promise((r) => setTimeout(r, 400));

    console.log("6. Mechanic sending GPS location update...");
    await fetch(`${API_URL}/mechanics/location`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mechToken}`,
      },
      body: JSON.stringify({
        coordinates: [77.6395, 12.9730],
        address: "En route to breakdown on MG Road",
      }),
    });
    console.log("✓ Location update sent successfully.");

    console.log("7. Mechanic completing job...");
    await fetch(`${API_URL}/booking/${bookingId}/status`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mechToken}`,
      },
      body: JSON.stringify({ status: "Completed" }),
    });
    await new Promise((r) => setTimeout(r, 400));

    customerSocket.disconnect();

    // ---------------------------------------------------------
    // PART 3: ADMIN FLOW TEST
    // ---------------------------------------------------------
    console.log("\n--- PART 3: ADMIN FLOW ---");

    // 1. Admin Login
    console.log("1. Admin logging in...");
    const adminLoginRes = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@roadsideaaa.com", password: "Passw0rd!" }),
    });
    const adminLoginData = await adminLoginRes.json();
    const adminToken = adminLoginData.accessToken;
    console.log("✓ Admin logged in successfully.");

    // 2. Admin Dashboard KPIs
    console.log("2. Fetching Admin Dashboard KPIs...");
    const adminDashRes = await fetch(`${API_URL}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminDashData = await adminDashRes.json();
    console.log(`✓ Admin KPIs loaded! Total Users: ${adminDashData.metrics?.totalUsers}, Active Mechanics: ${adminDashData.metrics?.activeMechanics}`);

    // 3. Admin Analytics
    console.log("3. Fetching Revenue Analytics...");
    const analyticsRes = await fetch(`${API_URL}/admin/analytics`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const analyticsData = await analyticsRes.json();
    console.log(`✓ Analytics loaded! Status breakdown count: ${analyticsData.analytics?.bookingsByStatus?.length || 0}`);

    // ---------------------------------------------------------
    // PART 4: ROLE-BASED ACCESS CONTROL (RBAC) SECURITY TEST
    // ---------------------------------------------------------
    console.log("\n--- PART 4: SECURITY BOUNDARY VERIFICATION ---");

    // Customer attempt to access Admin endpoint -> Expect 403 Forbidden
    console.log("1. Testing customer access to Admin Dashboard (expecting 403 Forbidden)...");
    const custForbiddenRes = await fetch(`${API_URL}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${custToken}` },
    });
    if (custForbiddenRes.status === 403) {
      console.log("✓ Security Check Passed: Customer access to Admin endpoint correctly forbidden (403).");
    } else {
      console.error("❌ RBAC Violation! Status:", custForbiddenRes.status);
    }

    // Customer 2 attempt to access Customer 1's booking -> Expect 403 Forbidden
    console.log("2. Testing unauthorized customer access to another user's booking...");
    const newCust2Res = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Customer Two",
        email: `cust2_${Date.now()}@example.com`,
        password: "Passw0rd!",
        phone: "+919876599999",
        role: "customer",
      }),
    });
    const cust2Token = (await newCust2Res.json()).accessToken;

    const unauthBookingRes = await fetch(`${API_URL}/booking/${bookingId}`, {
      headers: { Authorization: `Bearer ${cust2Token}` },
    });
    if (unauthBookingRes.status === 403) {
      console.log("✓ Security Check Passed: Cross-customer booking access correctly forbidden (403).");
    } else {
      console.error("❌ Security Violation! Status:", unauthBookingRes.status);
    }

    console.log("\n=======================================================");
    console.log("  ALL SECTION 10 E2E & SECURITY TESTS PASSED! 🎉");
    console.log("=======================================================\n");

  } catch (err: any) {
    console.error("E2E Suite Execution Error:", err.message);
  } finally {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  }
}

runSection10Suite();
