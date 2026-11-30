import { z } from "zod";

const registrationRoleSchema = z.enum(["customer", "mechanic"]);
const phoneNumberSchema = z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter a valid phone number with country code");

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2),
    password: z.string().min(8),
    verificationToken: z.string().min(32).max(128),
    role: registrationRoleSchema.default("customer"),
    serviceCategories: z.array(z.string()).optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email().optional(),
    phone: phoneNumberSchema.optional(),
    password: z.string().min(8),
  }).refine(({ email, phone }) => Boolean(email) !== Boolean(phone), {
    message: "Provide either email or mobile number",
  }),
});

export const otpRequestSchema = z.object({
  body: z.object({
    phone: phoneNumberSchema,
  }),
});

export const otpVerifySchema = z.object({
  body: z.object({
    phone: phoneNumberSchema,
    otp: z.string().regex(/^\d{6}$/, "OTP must be six digits"),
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
