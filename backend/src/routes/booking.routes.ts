import { Router } from "express";
import { bookingHistory, createBooking, getBookingById, rejectBooking, updateBookingStatus } from "../controllers/booking.controller";
import { authenticate, authorize } from "../middleware/auth.middleware";
import { validate } from "../middleware/validate.middleware";
import { bookingSchema, bookingStatusSchema } from "../utils/schemas";

export const bookingRoutes = Router();

bookingRoutes.use(authenticate);
bookingRoutes.post("/", authorize("customer", "admin"), validate(bookingSchema), createBooking);
bookingRoutes.get("/history", authorize("customer", "mechanic", "admin"), bookingHistory);
bookingRoutes.post("/:id/reject", authorize("mechanic"), rejectBooking);
bookingRoutes.get("/:id", authorize("customer", "mechanic", "admin"), getBookingById);
bookingRoutes.put("/:id/status", authorize("customer", "mechanic", "admin"), validate(bookingStatusSchema), updateBookingStatus);
