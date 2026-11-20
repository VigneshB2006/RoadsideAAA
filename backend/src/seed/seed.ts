import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDatabase } from "../config/db";
import { env } from "../config/env";
import { Booking } from "../models/Booking";
import { Complaint } from "../models/Complaint";
import { Invoice } from "../models/Invoice";
import { Mechanic } from "../models/Mechanic";
import { Notification } from "../models/Notification";
import { Review } from "../models/Review";
import { Service } from "../models/Service";
import { User } from "../models/User";
import { Vehicle } from "../models/Vehicle";

const services = [
  ["Breakdown Repair", "breakdown-repair", "Certified roadside diagnosis and fast repair.", 799, 18],
  ["Flat Tire Repair", "flat-tire-repair", "Puncture repair and spare wheel replacement.", 499, 14],
  ["Battery Jump Start", "battery-jump-start", "Jump start, terminal cleanup, and battery health scan.", 599, 12],
  ["Fuel Delivery", "fuel-delivery", "Emergency fuel delivery from verified partners.", 399, 20],
  ["Towing", "towing", "Flatbed and wheel-lift towing with live tracking.", 1299, 24],
  ["Engine Diagnostics", "engine-diagnostics", "Mobile diagnostic scanning and triage.", 999, 22],
  ["Lockout Assistance", "lockout-assistance", "Secure vehicle unlock by vetted technicians.", 699, 16],
  ["Brake Repair", "brake-repair", "Emergency brake checks and safe recovery.", 1199, 26],
  ["Electrical Repair", "electrical-repair", "Fuse, wiring, alternator, and lighting support.", 899, 21],
] as const;

async function seed() {
  if (env.NODE_ENV === "production") {
    throw new Error("The demo seed script is disabled in production because it deletes existing data.");
  }

  await connectDatabase();
  await Promise.all([
    Booking.deleteMany({}),
    Complaint.deleteMany({}),
    Invoice.deleteMany({}),
    Mechanic.deleteMany({}),
    Notification.deleteMany({}),
    Review.deleteMany({}),
    Service.deleteMany({}),
    User.deleteMany({}),
    Vehicle.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash("Passw0rd!", 12);

  const [customer, mechanicUser, admin] = await User.create([
    {
      name: "Priya Sharma",
      email: "customer@roadsideaaa.com",
      passwordHash,
      phone: "+919876543210",
      role: "customer",
    },
    {
      name: "Arjun Mehta",
      email: "mechanic@roadsideaaa.com",
      passwordHash,
      phone: "+919812345678",
      role: "mechanic",
    },
    {
      name: "Admin Operator",
      email: "admin@roadsideaaa.com",
      passwordHash,
      phone: "+910000000001",
      role: "admin",
    },
  ]);

  const serviceDocs = await Service.create(
    services.map(([name, slug, description, basePrice, averageEtaMinutes]) => ({
      name,
      slug,
      description,
      basePrice,
      averageEtaMinutes,
    })),
  );

  const vehicle = await Vehicle.create({
    user: customer._id,
    name: "Hyundai Creta SX",
    registrationNumber: "KA05AA4321",
    type: "suv",
    make: "Hyundai",
    model: "Creta",
    year: 2024,
    fuelType: "petrol",
    healthScore: 88,
    lastServiceAt: new Date("2026-06-12"),
  });

  const mechanic = await Mechanic.create({
    user: mechanicUser._id,
    businessName: "Arjun Roadside Care",
    serviceCategories: ["Battery Jump Start", "Breakdown Repair", "Electrical Repair", "Flat Tire Repair"],
    verificationStatus: "verified",
    verificationDocuments: [
      { type: "identity", url: "https://example.com/id.pdf", status: "approved" },
      { type: "license", url: "https://example.com/license.pdf", status: "approved" },
    ],
    availability: true,
    ratingAverage: 4.96,
    ratingCount: 420,
    completedJobs: 1240,
    earningsToday: 28450,
    totalEarnings: 1884000,
    currentLocation: {
      type: "Point",
      coordinates: [77.6408, 12.9784],
      address: "Indiranagar, Bengaluru",
      updatedAt: new Date(),
    },
  });

  const batteryService = serviceDocs.find((service) => service.name === "Battery Jump Start");

  const booking = await Booking.create({
    code: "RAA-24091",
    customer: customer._id,
    mechanic: mechanic._id,
    vehicle: vehicle._id,
    service: batteryService?._id,
    serviceType: "Battery Jump Start",
    customerLocation: {
      type: "Point",
      coordinates: [77.6412, 12.9719],
      address: "Indiranagar, Bengaluru",
    },
    mechanicLocation: {
      type: "Point",
      coordinates: [77.6408, 12.9784],
      address: "Indiranagar, Bengaluru",
    },
    status: "Mechanic On The Way",
    estimate: {
      basePrice: 599,
      distanceFee: 120,
      surgeFee: 0,
      discount: 0,
      total: 719,
    },
    etaMinutes: 8,
    notes: "Car battery is not responding.",
    acceptedAt: new Date(),
  });

  await Invoice.create({
    booking: booking._id,
    customer: customer._id,
    mechanic: mechanic._id,
    lineItems: [
      { label: "Battery Jump Start", amount: 599 },
      { label: "Distance fee", amount: 120 },
    ],
    subtotal: 719,
    tax: 0,
    discount: 0,
    total: 719,
    paymentStatus: "pending",
  });

  await Notification.create([
    {
      user: customer._id,
      title: "Mechanic accepted",
      message: "Arjun Mehta accepted RAA-24091 and is on the way.",
      channel: "in-app",
      metadata: { booking: booking._id },
    },
    {
      user: admin._id,
      title: "Live request",
      message: "Battery Jump Start request is active in Bengaluru.",
      channel: "in-app",
      metadata: { booking: booking._id },
    },
  ]);

  await Complaint.create({
    customer: customer._id,
    booking: booking._id,
    title: "Invoice clarification",
    description: "Customer asked for a line-item explanation of distance fee.",
    priority: "low",
    status: "in_review",
  });

  await Review.create({
    booking: booking._id,
    customer: customer._id,
    mechanic: mechanic._id,
    rating: 5,
    comment: "Fast arrival and clear communication.",
  });

  console.log("Seed complete");
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
