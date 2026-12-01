"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { api } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import type { ServiceStatus } from "@/types";

export type TrackedBooking = {
  _id: string;
  code: string;
  serviceType: string;
  status: ServiceStatus;
  etaMinutes?: number;
  notes?: string;
  customerLocation?: {
    coordinates: [number, number];
    address: string;
  };
  mechanicLocation?: {
    coordinates?: [number, number];
    address?: string;
    updatedAt?: string;
  };
  vehicleType?: string;
  vehicleName?: string;
  registrationNumber?: string;
  faultDescription?: string;
  customer?: {
    _id: string;
    name: string;
    email?: string | null;
    phone: string;
  };
  mechanic?: {
    _id?: string;
    businessName?: string;
    ratingAverage?: number;
    user?: {
      name?: string;
      phone?: string;
      email?: string | null;
    };
  };
  vehicle?: {
    _id?: string;
    name?: string;
    registrationNumber?: string;
    plate?: string;
    make?: string;
    model?: string;
  };
  estimate?: {
    basePrice: number;
    distanceFee: number;
    total: number;
  };
  createdAt?: string;
};

function isTrackedBookingUpdate(value: Partial<TrackedBooking> & { _id?: string; status: ServiceStatus }): value is TrackedBooking {
  return typeof value._id === "string" &&
    typeof value.code === "string" &&
    typeof value.serviceType === "string" &&
    typeof value.status === "string" &&
    typeof value.createdAt === "string";
}

export function useBookingTracking(initialBookingId?: string | null) {
  const [booking, setBooking] = useState<TrackedBooking | null>(null);
  const [mechanicCoords, setMechanicCoords] = useState<[number, number] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toastNotification, setToastNotification] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<"connected" | "disconnected" | "reconnecting">("connected");
  const [usingFallbackPolling, setUsingFallbackPolling] = useState<boolean>(false);

  const prevStatusRef = useRef<string | null>(null);

  const triggerToast = useCallback((msg: string) => {
    setToastNotification(msg);
    setTimeout(() => {
      setToastNotification(null);
    }, 5000);
  }, []);

  // Fetch booking details from REST API
  const fetchBooking = useCallback(async (id?: string | null) => {
    try {
      let targetId = id;
      if (!targetId) {
        // Fetch latest active booking for logged in customer
        const { data: historyData } = await api.get("/booking/history");
        if (historyData.success && historyData.bookings?.length > 0) {
          targetId = historyData.bookings[0]._id;
        }
      }

      if (!targetId) {
        setIsLoading(false);
        return null;
      }

      const { data } = await api.get(`/booking/${targetId}`);
      if (data.success && data.booking) {
        const fetchedBooking = data.booking as TrackedBooking;
        setBooking(fetchedBooking);
          setMechanicCoords(fetchedBooking.mechanicLocation?.coordinates || null);
        setError(null);
        return fetchedBooking;
      }
    } catch (err: unknown) {
      console.warn("Failed to fetch booking details:", err);
      if (err && typeof err === "object" && "response" in err) {
        const responseData = (err as { response?: { data?: { message?: string } } }).response?.data;
        setError(responseData?.message || "Failed to load booking tracking information");
      } else {
        setError("Failed to load booking tracking information");
      }
    } finally {
      setIsLoading(false);
    }
    return null;
  }, []);

  // Socket Connection & Real-Time Listeners
  useEffect(() => {
    let isSubscribed = true;
    let cleanupSocket: (() => void) | null = null;

    async function initTracking() {
      setIsLoading(true);
      const activeBooking = await fetchBooking(initialBookingId);
      if (!isSubscribed) return;

      const bookingIdToTrack = activeBooking?._id || initialBookingId;
      if (!bookingIdToTrack) return;

      const socket = getSocket();

      if (!socket) {
        setConnectionStatus("disconnected");
        setUsingFallbackPolling(true);
        return;
      }

      const handleConnect = () => {
        setConnectionStatus("connected");
        setUsingFallbackPolling(false);
        socket.emit("join_booking", bookingIdToTrack);
      };

      const handleDisconnect = () => {
        setConnectionStatus("disconnected");
        setUsingFallbackPolling(true);
      };

      const handleReconnect = () => {
        setConnectionStatus("connected");
        setUsingFallbackPolling(false);
        socket.emit("join_booking", bookingIdToTrack);
        fetchBooking(bookingIdToTrack);
      };

      const handleStatusUpdate = (data: { bookingId: string; booking: Partial<TrackedBooking> & { _id?: string; status: ServiceStatus } }) => {
        if (data.bookingId === bookingIdToTrack || data.booking?._id === bookingIdToTrack) {
          const updated = data.booking;
          if (!isTrackedBookingUpdate(updated)) {
            void fetchBooking(bookingIdToTrack);
            return;
          }
          setBooking(updated);
          if (updated.mechanicLocation?.coordinates) {
            setMechanicCoords(updated.mechanicLocation.coordinates);
          }

          if (prevStatusRef.current && prevStatusRef.current !== updated.status) {
            switch (updated.status) {
              case "Accepted":
                triggerToast("Your mechanic accepted the request.");
                break;
              case "Mechanic On The Way":
                triggerToast("Your mechanic is on the way!");
                break;
              case "Arrived":
                triggerToast("Your mechanic has arrived at your location.");
                break;
              case "Repair Started":
                triggerToast("Repair work has started on your vehicle.");
                break;
              case "Completed":
                triggerToast("Your service has been completed!");
                break;
              case "Cancelled":
                triggerToast("Service request was cancelled.");
                break;
              default:
                triggerToast(`Booking status updated to ${updated.status}`);
            }
          }
          prevStatusRef.current = updated.status;
        }
      };

      const handleLocationUpdate = (data: {
        bookingId: string;
        coordinates: [number, number];
        address?: string;
        updatedAt?: string;
      }) => {
        if (data.bookingId === bookingIdToTrack) {
          setMechanicCoords(data.coordinates);
          setBooking((current) => current ? {
            ...current,
            mechanicLocation: {
              ...current.mechanicLocation,
              coordinates: data.coordinates,
              address: data.address || current.mechanicLocation?.address,
              updatedAt: data.updatedAt || new Date().toISOString(),
            },
          } : current);
        }
      };

      if (socket.connected) {
        handleConnect();
      } else {
        socket.connect();
      }

      socket.on("connect", handleConnect);
      socket.on("disconnect", handleDisconnect);
      socket.on("reconnect", handleReconnect);
      socket.on("status_update", handleStatusUpdate);
      socket.on("mechanic_location", handleLocationUpdate);

      cleanupSocket = () => {
        socket.off("connect", handleConnect);
        socket.off("disconnect", handleDisconnect);
        socket.off("reconnect", handleReconnect);
        socket.off("status_update", handleStatusUpdate);
        socket.off("mechanic_location", handleLocationUpdate);
        socket.emit("leave_booking", bookingIdToTrack);
      };
    }

    initTracking();

    return () => {
      isSubscribed = false;
      cleanupSocket?.();
    };
  }, [initialBookingId, fetchBooking, triggerToast]);

  // Fallback Polling if socket disconnects
  useEffect(() => {
    if (!usingFallbackPolling || !booking?._id) return;

    const intervalId = setInterval(() => {
      fetchBooking(booking._id);
    }, 5000);

    return () => clearInterval(intervalId);
  }, [usingFallbackPolling, booking?._id, fetchBooking]);

  return {
    booking,
    mechanicCoords,
    isLoading,
    error,
    toastNotification,
    connectionStatus,
    usingFallbackPolling,
    refetchBooking: () => fetchBooking(booking?._id || initialBookingId),
  };
}
