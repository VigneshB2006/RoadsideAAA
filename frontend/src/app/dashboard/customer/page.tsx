"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Car, Clock3, MapPin, Phone, UserRound, Wrench } from "lucide-react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/dashboards/dashboard-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import type { ServiceStatus } from "@/types";

type CustomerBooking = {
  _id: string;
  code: string;
  status: ServiceStatus;
  vehicleType?: string;
  vehicleName?: string;
  registrationNumber?: string;
  problemCategory?: string;
  faultDescription?: string;
  createdAt: string;
  customerLocation?: { address?: string };
  mechanic?: { businessName?: string; user?: { name?: string; phone?: string } } | null;
};

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    return (error.response?.data as { message?: string } | undefined)?.message || "Unable to load your bookings.";
  }
  return error instanceof Error ? error.message : "Unable to load your bookings.";
}

function isActive(status: ServiceStatus) {
  return !["Completed", "Booking completed", "Cancelled", "Repair Completed", "Payment Pending"].includes(status);
}

export default function CustomerDashboardPage() {
  const { user, isLoading: isLoadingAuth } = useAuth();
  const {
    data: bookings = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["customer-bookings", user?.id],
    queryFn: async () => {
      const { data } = await api.get("/booking/history");
      if (!data.success || !Array.isArray(data.bookings)) throw new Error(data.message || "Invalid booking history response.");
      return data.bookings as CustomerBooking[];
    },
    enabled: !isLoadingAuth && user?.role === "customer",
    retry: 1,
  });

  const currentBooking = bookings.find((booking) => isActive(booking.status));
  const history = bookings.filter((booking) => booking._id !== currentBooking?._id);

  return (
    <ProtectedRoute allowedRoles={["customer"]}>
      <DashboardShell
        title="Customer Dashboard"
        subtitle="Book roadside help, follow your current request, and review past bookings."
        role="Customer"
        icon={Car}
      >
        <div className="space-y-5">
          <Card id="book-assistance" className="border-blue-200 bg-blue-50/50">
            <CardContent className="flex flex-col items-start justify-between gap-4 py-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-semibold">Need roadside assistance?</h2>
                <p className="mt-1 text-sm text-muted-foreground">Share your vehicle issue and current location to request a mechanic.</p>
              </div>
              <Button asChild><Link href="/booking">Book Assistance</Link></Button>
            </CardContent>
          </Card>

          <Card id="current-booking">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-primary" />Current Booking</CardTitle>
              <CardDescription>Your latest request that has not been completed or cancelled.</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? <Skeleton className="h-28 rounded-lg" /> : isError ? (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                  <p>{getErrorMessage(error)}</p>
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => refetch()}>Retry</Button>
                </div>
              ) : currentBooking ? (
                <div className="rounded-xl border bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{currentBooking.problemCategory || currentBooking.status}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {currentBooking.vehicleName || "Vehicle"}{currentBooking.vehicleType ? ` · ${currentBooking.vehicleType}` : ""}
                      </p>
                    </div>
                    <Badge variant={currentBooking.status === "Booking completed" ? "green" : "blue"}>{currentBooking.status}</Badge>
                  </div>
                  <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {currentBooking.customerLocation?.address || "Location not provided"}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {currentBooking.code} · Booked {new Date(currentBooking.createdAt).toLocaleString()}
                  </p>
                  {currentBooking.mechanic ? (
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3 text-sm">
                      <span className="flex items-center gap-2 font-medium">
                        <Wrench className="h-4 w-4 text-primary" />
                        {currentBooking.mechanic.user?.name || currentBooking.mechanic.businessName || "Assigned mechanic"}
                      </span>
                      {currentBooking.mechanic.user?.phone ? (
                        <a className="flex items-center gap-1 text-primary hover:underline" href={`tel:${currentBooking.mechanic.user.phone}`}>
                          <Phone className="h-4 w-4" />{currentBooking.mechanic.user.phone}
                        </a>
                      ) : null}
                    </div>
                  ) : null}
                  <Button asChild size="sm" variant="outline" className="mt-4">
                    <Link href={`/tracking?id=${currentBooking._id}`}>View status and location</Link>
                  </Button>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed p-5 text-center">
                  <p className="text-sm text-muted-foreground">You don&apos;t have a current booking.</p>
                  <Button asChild size="sm" className="mt-3"><Link href="/booking">Book Assistance</Link></Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card id="booking-history">
            <CardHeader>
              <CardTitle>Booking History</CardTitle>
              <CardDescription>Your previous assistance requests.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {isLoading ? <Skeleton className="h-20 rounded-lg" /> : isError ? (
                <p className="text-sm text-muted-foreground">{getErrorMessage(error)}</p>
              ) : history.length ? history.map((booking) => (
                <div key={booking._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                  <div>
                    <p className="font-medium">{booking.problemCategory || booking.status} · {booking.vehicleName || "Vehicle"}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{booking.code} · {new Date(booking.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={["Completed", "Booking completed"].includes(booking.status) ? "green" : booking.status === "Cancelled" ? "red" : "neutral"}>
                      {booking.status}
                    </Badge>
                    <Button asChild size="sm" variant="outline"><Link href={`/tracking?id=${booking._id}`}>Details</Link></Button>
                  </div>
                </div>
              )) : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Your booking history will appear here.</p>}
            </CardContent>
          </Card>

          <Card id="profile">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><UserRound className="h-5 w-5 text-primary" />Profile</CardTitle>
              <CardDescription>Your account contact details.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Name</p><p className="mt-1 font-medium">{user?.name || "—"}</p></div>
              <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Phone</p><p className="mt-1 font-medium">{user?.phone || "—"}</p></div>
            </CardContent>
          </Card>
        </div>
      </DashboardShell>
    </ProtectedRoute>
  );
}
