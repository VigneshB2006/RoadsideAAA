import type { Server as HTTPServer } from "http";
import { Server as SocketIOServer, type Socket } from "socket.io";
import { env } from "./config/env";
import { Booking } from "./models/Booking";
import { Mechanic } from "./models/Mechanic";
import { verifyAccessToken, type TokenPayload } from "./utils/jwt";
import { distanceInKm, getFreshCoordinates } from "./utils/distance";

export interface AuthenticatedSocket extends Socket {
  user?: TokenPayload;
}

let io: SocketIOServer | null = null;

export function initSocket(server: HTTPServer) {
  io = new SocketIOServer(server, {
    cors: {
      origin: env.CLIENT_ORIGIN,
      methods: ["GET", "POST", "PUT"],
      credentials: true,
    },
  });

  // JWT Authentication Middleware for Socket Connection
  io.use((socket: AuthenticatedSocket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith("Bearer ")
          ? socket.handshake.headers.authorization.slice(7)
          : undefined);

      if (!token) {
        return next(new Error("Authentication token required"));
      }

      const payload = verifyAccessToken(token);
      socket.user = payload;
      return next();
    } catch {
      return next(new Error("Invalid or expired authentication token"));
    }
  });

  io.on("connection", (socket: AuthenticatedSocket) => {
    const user = socket.user;
    if (!user) return;

    // Join personal user room
    socket.join(`user:${user.id}`);

    // Join specific booking room after verifying authorization
    socket.on("join_booking", async (bookingId: string) => {
      try {
        if (!bookingId) return;

        const booking = await Booking.findById(bookingId);
        if (!booking) return;

        // Authorization check: Customer owner, assigned mechanic, or admin
        let isAuthorized = false;

        if (user.role === "admin") {
          isAuthorized = true;
        } else if (user.role === "customer" && String(booking.customer) === user.id) {
          isAuthorized = true;
        } else if (user.role === "mechanic") {
          const mechanicDoc = await Mechanic.findOne({ user: user.id });
          const canSeeAvailableOrder = Boolean(
            mechanicDoc?.verificationStatus === "verified" &&
            mechanicDoc.availability &&
            !booking.mechanic &&
            ["Waiting for mechanic", "Requested"].includes(booking.status) &&
            !(booking.rejectedByMechanics || []).some((id) => String(id) === String(mechanicDoc._id)) &&
            (() => {
              const distance = distanceInKm(
                booking.customerLocation?.coordinates,
                getFreshCoordinates(mechanicDoc.currentLocation),
              );
              return distance === null || distance <= env.DISPATCH_RADIUS_KM;
            })(),
          );
          if (
            (mechanicDoc && String(booking.mechanic) === String(mechanicDoc._id)) ||
            canSeeAvailableOrder
          ) {
            isAuthorized = true;
          }
        }

        if (isAuthorized) {
          socket.join(`booking:${bookingId}`);
          socket.emit("joined_booking", { bookingId });
        } else {
          socket.emit("error", { message: "Unauthorized to join this booking room" });
        }
      } catch (err) {
        console.error("Error joining booking room:", err);
      }
    });

    socket.on("leave_booking", (bookingId: string) => {
      if (bookingId) {
        socket.leave(`booking:${bookingId}`);
      }
    });

    socket.on("disconnect", () => {
      // Socket disconnected cleanly
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitBookingStatusUpdate(bookingId: string, booking: any) {
  if (!io) return;
  const safeBooking = booking?.toObject ? booking.toObject() : { ...booking };
  delete safeBooking.estimate;
  io.to(`booking:${bookingId}`).emit("status_update", {
    bookingId,
    booking: { _id: safeBooking._id, status: safeBooking.status },
  });

  if (booking.customer) {
    const customerId = typeof booking.customer === "object" ? booking.customer._id || booking.customer.id : booking.customer;
    const customerBooking = { ...safeBooking };
    delete customerBooking.finalServiceAmount;
    io.to(`user:${customerId}`).emit("status_update", { bookingId, booking: customerBooking });
  }

  const mechanicUser = booking.mechanic?.user;
  const mechanicUserId = typeof mechanicUser === "object"
    ? mechanicUser._id || mechanicUser.id
    : undefined;
  if (mechanicUserId) {
    io.to(`user:${mechanicUserId}`).emit("status_update", { bookingId, booking: safeBooking });
  }
}

export function emitMechanicLocation(
  bookingId: string,
  location: { coordinates: [number, number]; address?: string },
  customerId: string,
  mechanicUserId: string,
) {
  if (!io) return;
  const update = {
    bookingId,
    coordinates: location.coordinates,
    address: location.address,
    updatedAt: new Date().toISOString(),
  };
  io.to(`user:${customerId}`).emit("mechanic_location", update);
  io.to(`user:${mechanicUserId}`).emit("mechanic_location", update);
}

export function emitNewBooking(booking: any) {
  if (!io) return;
  void (async () => {
    const mechanics = await Mechanic.find({
      verificationStatus: "verified",
      availability: true,
    }).select("user currentLocation");

    for (const mechanic of mechanics) {
      const customerCoordinates = booking.customerLocation?.coordinates;
      const mechanicCoordinates = getFreshCoordinates(mechanic.currentLocation);
      const distanceKm = distanceInKm(customerCoordinates, mechanicCoordinates);
      if (distanceKm !== null && distanceKm > env.DISPATCH_RADIUS_KM) continue;

      io?.to(`user:${mechanic.user}`).emit("new_booking", { booking: { _id: booking._id } });
    }
  })().catch((error: unknown) => console.error("Could not dispatch booking notifications:", error));
}
