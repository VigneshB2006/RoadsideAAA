import { z } from "zod";

const roleSchema = z.enum(["customer", "mechanic", "admin"]);

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(8),
    phone: z.string().min(8),
    role: roleSchema.default("customer"),
    serviceCategories: z.array(z.string()).optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(8),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(20),
  }),
});

export const vehicleSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    registrationNumber: z.string().min(4),
    type: z.enum(["car", "bike", "truck", "suv", "van"]).default("car"),
    make: z.string().optional(),
    model: z.string().optional(),
    year: z.number().int().min(1980).max(2100).optional(),
    fuelType: z.enum(["petrol", "diesel", "ev", "hybrid", "cng"]).optional(),
  }),
});

export const bookingSchema = z.object({
  body: z.object({
    vehicleId: z.string().optional(),
    mechanicId: z.string().optional(),
    serviceId: z.string().optional(),
    serviceType: z.string().min(2),
    customerLocation: z.object({
      address: z.string().min(2),
      coordinates: z.tuple([z.number(), z.number()]),
    }),
    notes: z.string().max(500).optional(),
    couponCode: z.string().optional(),
  }),
});

export const bookingStatusSchema = z.object({
  body: z.object({
    status: z.enum([
      "Requested",
      "Accepted",
      "Mechanic On The Way",
      "Arrived",
      "Repair Started",
      "Repair Completed",
      "Payment Pending",
      "Completed",
      "Cancelled",
    ]),
    repairNotes: z.string().max(500).optional(),
  }),
});

export const locationSchema = z.object({
  body: z.object({
    coordinates: z.tuple([z.number(), z.number()]),
    address: z.string().optional(),
  }),
});

export const mechanicStatusSchema = z.object({
  body: z.object({
    availability: z.boolean(),
  }),
});

export const verifyMechanicSchema = z.object({
  body: z.object({
    verificationStatus: z.enum(["pending", "verified", "rejected"]),
    notes: z.string().optional(),
  }),
});
