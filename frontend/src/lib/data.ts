import type { BookingRequest, EmergencyService, MechanicProfile, ServiceStatus, Vehicle } from "@/types";

export const emergencyServices: EmergencyService[] = [
  {
    name: "Breakdown Repair",
    description: "Certified roadside diagnosis and fast fixes for stalled vehicles.",
    basePrice: 799,
    eta: "18 min",
    accent: "blue",
  },
  {
    name: "Flat Tire Repair",
    description: "Puncture repair, spare replacement, and safe wheel inspection.",
    basePrice: 499,
    eta: "14 min",
    accent: "amber",
  },
  {
    name: "Battery Jump Start",
    description: "Jump start, terminal cleanup, and battery health scan.",
    basePrice: 599,
    eta: "12 min",
    accent: "green",
  },
  {
    name: "Fuel Delivery",
    description: "Verified partner fuel drop with digital invoice trail.",
    basePrice: 399,
    eta: "20 min",
    accent: "amber",
  },
  {
    name: "Towing",
    description: "Flatbed and wheel-lift towing with live arrival tracking.",
    basePrice: 1299,
    eta: "24 min",
    accent: "blue",
  },
  {
    name: "Engine Diagnostics",
    description: "Mobile scan tools and triage for engine warning issues.",
    basePrice: 999,
    eta: "22 min",
    accent: "red",
  },
  {
    name: "Lockout Assistance",
    description: "Secure vehicle unlock by vetted roadside technicians.",
    basePrice: 699,
    eta: "16 min",
    accent: "green",
  },
  {
    name: "Brake Repair",
    description: "Emergency brake checks, fluid inspection, and safe recovery.",
    basePrice: 1199,
    eta: "26 min",
    accent: "red",
  },
  {
    name: "Electrical Repair",
    description: "Fuse, wiring, alternator, and lighting issue support.",
    basePrice: 899,
    eta: "21 min",
    accent: "blue",
  },
];

export const stats = [
  { label: "Trusted Mechanics", value: "8,400+" },
  { label: "Successful Repairs", value: "2.1M" },
  { label: "Average Response", value: "14 min" },
  { label: "Cities Covered", value: "120+" },
];

export const processSteps = [
  "Vehicle Breakdown",
  "Choose Service",
  "Share Current Location",
  "Nearby Mechanics",
  "Select Mechanic",
  "Price Estimate",
  "Confirm Booking",
  "Mechanic Accepts",
  "Live Tracking",
  "Repair Completed",
  "Invoice",
  "Rating",
];

export const statusFlow: ServiceStatus[] = [
  "Requested",
  "Accepted",
  "Mechanic On The Way",
  "Arrived",
  "Repair Started",
  "Repair Completed",
  "Payment Pending",
  "Completed",
];

export const mechanics: MechanicProfile[] = [
  {
    name: "Arjun Mehta",
    speciality: "EV and diagnostics",
    rating: 4.96,
    eta: "9 min",
    jobs: 1240,
    distance: "1.8 km",
    verified: true,
  },
  {
    name: "Nisha Rao",
    speciality: "Battery and electrical",
    rating: 4.91,
    eta: "12 min",
    jobs: 980,
    distance: "2.4 km",
    verified: true,
  },
  {
    name: "Rahul Iyer",
    speciality: "Towing partner",
    rating: 4.88,
    eta: "17 min",
    jobs: 1530,
    distance: "3.1 km",
    verified: true,
  },
];

export const vehicles: Vehicle[] = [
  { name: "Hyundai Creta SX", plate: "KA 05 AA 4321", health: 88, lastService: "12 Jun 2026" },
  { name: "Honda Activa 6G", plate: "KA 03 HM 1180", health: 74, lastService: "28 May 2026" },
];

export const bookingRequests: BookingRequest[] = [
  {
    id: "RAA-24091",
    service: "Battery Jump Start",
    status: "Mechanic On The Way",
    vehicle: "Hyundai Creta SX",
    price: 599,
    eta: "8 min",
    location: "Indiranagar, Bengaluru",
  },
  {
    id: "RAA-23972",
    service: "Flat Tire Repair",
    status: "Completed",
    vehicle: "Honda Activa 6G",
    price: 499,
    eta: "Completed",
    location: "Koramangala, Bengaluru",
  },
  {
    id: "RAA-23844",
    service: "Engine Diagnostics",
    status: "Completed",
    vehicle: "Hyundai Creta SX",
    price: 999,
    eta: "Completed",
    location: "MG Road, Bengaluru",
  },
];

export const testimonials = [
  {
    name: "Priya S.",
    role: "Customer",
    quote: "The mechanic arrived before the ETA and the invoice matched the estimate exactly.",
  },
  {
    name: "Manav K.",
    role: "Fleet Owner",
    quote: "Roadside AAA gives our drivers a dependable emergency layer across multiple cities.",
  },
  {
    name: "Ananya R.",
    role: "Partner Mechanic",
    quote: "The partner dashboard keeps nearby jobs, payouts, and documents refreshingly simple.",
  },
];

export const partners = ["Tata Motors", "Shell", "Bosch Car Service", "Exide", "Mapbox", "ICICI Lombard"];

export const adminMetrics = [
  { label: "Total Users", value: "48,920", change: "+12.4%" },
  { label: "Active Mechanics", value: "8,412", change: "+8.1%" },
  { label: "Live Requests", value: "317", change: "+4.7%" },
  { label: "Completed Jobs", value: "22,840", change: "+18.2%" },
  { label: "Revenue", value: "INR 84.6L", change: "+21.5%" },
  { label: "Completion Rate", value: "96.8%", change: "+2.3%" },
];

export const chartData = [
  { label: "Mon", revenue: 62, bookings: 44 },
  { label: "Tue", revenue: 72, bookings: 51 },
  { label: "Wed", revenue: 58, bookings: 38 },
  { label: "Thu", revenue: 86, bookings: 67 },
  { label: "Fri", revenue: 91, bookings: 74 },
  { label: "Sat", revenue: 78, bookings: 61 },
  { label: "Sun", revenue: 95, bookings: 82 },
];
