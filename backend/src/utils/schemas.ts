import { z } from "zod";

const registrationRoleSchema = z.enum(["customer", "mechanic"]);
const phoneNumberSchema = z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter a valid phone number with country code");
const bookingPhoneValidationMessage =
  "Enter 7 to 15 digits. A leading + is optional; spaces, hyphens, and parentheses are allowed.";

function normalizeBookingPhoneNumber(phone: string) {
  const formattedPhone = phone.trim();
  if (
    formattedPhone.length === 0 ||
    formattedPhone.length > 30 ||
    !/^\+?[0-9 \t()-]+$/.test(formattedPhone)
  ) {
    return null;
  }

  let insideParentheses = false;
  for (const character of formattedPhone) {
    if (character === "(") {
      if (insideParentheses) return null;
      insideParentheses = true;
    } else if (character === ")") {
      if (!insideParentheses) return null;
      insideParentheses = false;
    }
  }
  if (insideParentheses) return null;

  const normalizedPhone = formattedPhone.replace(/[ \t()-]/g, "");
  return /^\+?\d{7,15}$/.test(normalizedPhone) ? normalizedPhone : null;
}

const bookingPhoneNumberSchema = z.string().transform((phone, context) => {
  const normalizedPhone = normalizeBookingPhoneNumber(phone);
  if (normalizedPhone === null) {
    context.addIssue({ code: "custom", message: bookingPhoneValidationMessage });
    return z.NEVER;
  }
  return normalizedPhone;
});

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2),
    phone: phoneNumberSchema,
    password: z.string().min(8),
    role: registrationRoleSchema.default("customer"),
    serviceCategories: z.array(z.string()).optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    phone: phoneNumberSchema,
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
    vehicleId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    serviceId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    serviceType: z.string().trim().min(2).max(100).optional(),
    vehicleType: z.enum(["car", "bike", "truck", "suv", "van"]).optional(),
    vehicleName: z.string().trim().min(2).max(100).optional(),
    registrationNumber: z.string().trim().min(2).max(30).optional(),
    problemCategory: z.enum([
      "Vehicle breakdown",
      "Engine problem",
      "Battery problem",
      "Tyre puncture",
      "Fuel problem",
      "Starting problem",
      "Accident assistance",
      "Other",
    ]).optional(),
    faultDescription: z.string().trim().min(3).max(1000).optional(),
    customerPhone: bookingPhoneNumberSchema.optional(),
    customerLocation: z.object({
      address: z.string().trim().min(2).max(300),
      coordinates: z.tuple([
        z.number().min(-180).max(180),
        z.number().min(-90).max(90),
      ]).optional(),
    }),
    notes: z.string().max(500).optional(),
  }).refine((body) => {
    const isLegacyRequest = !body.problemCategory;
    const hasVehicleDetails = Boolean(body.vehicleType && body.vehicleName && body.registrationNumber);
    return (isLegacyRequest || Boolean(body.vehicleId || hasVehicleDetails)) &&
      Boolean(body.problemCategory || body.serviceType || body.serviceId) &&
      (isLegacyRequest || Boolean(body.customerPhone)) &&
      (isLegacyRequest || Boolean(body.faultDescription));
  }, {
    message: "Provide vehicle details, a problem category, and a fault description",
  }),
});

export const bookingStatusSchema = z.object({
  body: z.object({
    status: z.enum([
      "Waiting for mechanic",
      "Mechanic accepted",
      "Mechanic travelling",
      "Mechanic arrived",
      "Work in progress",
      "Work completed",
      "Booking completed",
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
    finalServiceAmount: z.number().min(0).optional(),
  }).superRefine((body, ctx) => {
    const isCompletion = ["Work completed", "Completed"].includes(body.status);
    if (isCompletion && body.finalServiceAmount === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["finalServiceAmount"],
        message: "Enter the final service amount to complete this booking",
      });
    } else if (!isCompletion && body.finalServiceAmount !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["finalServiceAmount"],
        message: "The final service amount can only be recorded when completing a booking",
      });
    }
  }),
});

export const locationSchema = z.object({
  body: z.object({
    coordinates: z.tuple([
      z.number().min(-180).max(180),
      z.number().min(-90).max(90),
    ]),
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
