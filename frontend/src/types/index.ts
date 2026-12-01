export type UserRole = "customer" | "mechanic" | "admin";

export type ServiceStatus =
  | "Waiting for mechanic"
  | "Mechanic accepted"
  | "Mechanic travelling"
  | "Mechanic arrived"
  | "Work in progress"
  | "Work completed"
  | "Booking completed"
  | "Requested"
  | "Accepted"
  | "Mechanic On The Way"
  | "Arrived"
  | "Repair Started"
  | "Repair Completed"
  | "Payment Pending"
  | "Completed"
  | "Cancelled";

export type EmergencyService = {
  name: string;
  description: string;
  basePrice: number;
  eta: string;
  accent: "blue" | "amber" | "green" | "red";
};

export type MechanicProfile = {
  name: string;
  speciality: string;
  rating: number;
  eta: string;
  jobs: number;
  distance: string;
  verified: boolean;
};

export type BookingRequest = {
  id: string;
  service: string;
  status: ServiceStatus;
  vehicle: string;
  price: number;
  eta: string;
  location: string;
};

export type VehicleType = "car" | "bike" | "truck" | "suv" | "van";
export type FuelType = "petrol" | "diesel" | "ev" | "hybrid" | "cng";

export type Vehicle = {
  _id?: string;
  name: string;
  registrationNumber?: string;
  type?: VehicleType;
  make?: string;
  model?: string;
  year?: number;
  fuelType?: FuelType;
  healthScore?: number;
  lastServiceAt?: string;
  plate?: string;
  health?: number;
  lastService?: string;
};
