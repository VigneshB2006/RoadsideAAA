"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Car, MapPin, Phone, RefreshCw, Wrench } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { MockMap } from "@/components/dashboards/mock-map";
import { StatusTimeline } from "@/components/dashboards/status-timeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useBookingTracking } from "@/hooks/useBookingTracking";
import type { ServiceStatus } from "@/types";

function TrackingContent() {
  const searchParams = useSearchParams();
  const bookingId = searchParams.get("id");
  const {
    booking,
    mechanicCoords,
    isLoading,
    error,
    toastNotification,
    connectionStatus,
    usingFallbackPolling,
    refetchBooking,
  } = useBookingTracking(bookingId);

  const status = booking?.status || "Waiting for mechanic";
  const mechanic = booking?.mechanic;
  const mechanicName = mechanic?.user?.name || mechanic?.businessName;
  const vehicleName = booking?.vehicleName || booking?.vehicle?.name || "Vehicle";

  return (
    <main className="min-h-screen bg-background">
      {toastNotification ? (
        <div role="status" className="fixed right-4 top-4 z-50 rounded-xl border border-blue-200 bg-white p-4 text-sm font-medium text-blue-900 shadow-lg">
          {toastNotification}
        </div>
      ) : null}
      {connectionStatus !== "connected" ? (
        <div className="border-b bg-amber-50 px-4 py-2 text-center text-xs text-amber-800">
          Live connection unavailable. Showing the latest saved booking and location updates
          {usingFallbackPolling ? " (refreshing periodically)." : "."}
        </div>
      ) : null}

      <section className="border-b bg-white px-4 py-7 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={["Completed", "Booking completed"].includes(status) ? "green" : "blue"}>{status}</Badge>
              {booking?.code ? <Badge variant="neutral">{booking.code}</Badge> : null}
            </div>
            <h1 className="mt-3 text-2xl font-semibold text-foreground">Booking status and tracking</h1>
            <p className="mt-1 text-sm text-muted-foreground">Mechanic location is shown only when the assigned mechanic shares it.</p>
          </div>
          <div className="flex gap-2">
            <Button size="icon" variant="outline" aria-label="Refresh booking" onClick={() => void refetchBooking()}>
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button asChild variant="outline"><Link href="/dashboard/customer">Dashboard</Link></Button>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-5">
          <MockMap
            title="Assistance map"
            customerLocation={booking?.customerLocation}
            mechanicLocation={booking?.mechanicLocation?.coordinates
              ? { ...booking.mechanicLocation, coordinates: mechanicCoords || booking.mechanicLocation.coordinates }
              : undefined}
            mechanicName={mechanicName || "Mechanic not assigned"}
            status={status}
          />
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5 text-primary" />Breakdown location</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-medium">{booking?.customerLocation?.address || "Location not provided"}</p>
              {booking?.faultDescription ? <p className="mt-2 text-sm text-muted-foreground">{booking.faultDescription}</p> : null}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Current booking</CardTitle>
              <CardDescription>{booking?.code || "Waiting for booking details"}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoading ? <Skeleton className="h-24 rounded-lg" /> : error && !booking ? (
                <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
                </p>
              ) : booking ? (
                <>
                  <div className="flex items-center gap-3 rounded-lg border p-3">
                    <Car className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium">{vehicleName}</p>
                      <p className="text-xs text-muted-foreground">
                        {booking.vehicleType || "Vehicle type unavailable"}
                        {booking.registrationNumber ? ` · ${booking.registrationNumber}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center gap-2 font-medium">
                      <Wrench className="h-4 w-4 text-primary" />Assigned mechanic
                    </div>
                    {mechanic ? (
                      <>
                        <p className="mt-2">{mechanicName || "Mechanic"}</p>
                        {mechanic.user?.phone ? (
                          <a href={`tel:${mechanic.user.phone}`} className="mt-1 flex items-center gap-2 text-sm text-primary hover:underline">
                            <Phone className="h-4 w-4" />{mechanic.user.phone}
                          </a>
                        ) : <p className="mt-1 text-sm text-muted-foreground">Phone unavailable</p>}
                      </>
                    ) : <p className="mt-2 text-sm text-muted-foreground">Waiting for a mechanic to accept this booking.</p>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Booking time: {booking.createdAt ? new Date(booking.createdAt).toLocaleString() : "Unavailable"}
                  </p>
                </>
              ) : <p className="text-sm text-muted-foreground">No booking is available to track.</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Booking progress</CardTitle>
              <Badge variant="blue">{status}</Badge>
            </CardHeader>
            <CardContent><StatusTimeline current={status as ServiceStatus} /></CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}

export default function TrackingPage() {
  return (
    <ProtectedRoute allowedRoles={["customer", "mechanic", "admin"]}>
      <React.Suspense fallback={<div className="min-h-screen p-8"><Skeleton className="mx-auto h-96 max-w-4xl rounded-2xl" /></div>}>
        <TrackingContent />
      </React.Suspense>
    </ProtectedRoute>
  );
}
