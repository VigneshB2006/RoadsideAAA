"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Bell,
  Car,
  Clock3,
  FileText,
  MapPin,
  MessageCircle,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Star,
  Wrench,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { MockMap } from "@/components/dashboards/mock-map";
import { StatusTimeline } from "@/components/dashboards/status-timeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useBookingTracking } from "@/hooks/useBookingTracking";
import { formatCurrency } from "@/lib/utils";

function TrackingContent() {
  const searchParams = useSearchParams();
  const bookingIdParam = searchParams.get("id");

  const {
    booking,
    mechanicCoords,
    isLoading,
    error,
    toastNotification,
    connectionStatus,
    usingFallbackPolling,
    refetchBooking,
  } = useBookingTracking(bookingIdParam);

  const mechanicUser = booking?.mechanic?.user;
  const mechanicName = mechanicUser?.name || booking?.mechanic?.businessName || "Assigned Partner";
  const mechanicPhone = mechanicUser?.phone || "1800-ROADSIDE";
  const mechanicRating = booking?.mechanic?.ratingAverage || 4.96;

  const vehicleName = booking?.vehicle?.name || "Customer Vehicle";
  const vehiclePlate =
    booking?.vehicle?.registrationNumber || booking?.vehicle?.plate || "Registered Plate";

  const status = booking?.status || "Requested";
  const etaMinutes = booking?.etaMinutes || 14;

  const totalEstimate = booking?.estimate?.total || 799;

  return (
    <main className="min-h-screen bg-background">
      {/* Toast Notification Banner */}
      {toastNotification ? (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-3 rounded-xl border border-blue-500/30 bg-blue-600 p-4 text-white shadow-2xl animate-in fade-in slide-in-from-top-2">
          <Bell className="h-5 w-5 shrink-0" />
          <span className="text-sm font-semibold">{toastNotification}</span>
        </div>
      ) : null}

      {/* Disconnection Warning Banner */}
      {connectionStatus !== "connected" ? (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-center text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center justify-center gap-2">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          <span>Connection interrupted. Reconnecting live tracking...</span>
          {usingFallbackPolling ? <span className="opacity-75">(Fallback polling active)</span> : null}
        </div>
      ) : null}

      {/* Header Banner */}
      <section className="border-b bg-card/55 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={status === "Completed" ? "green" : status === "Cancelled" ? "red" : "amber"}>
                <Clock3 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                Live Tracking
              </Badge>
              {booking?.code ? <Badge variant="blue">{booking.code}</Badge> : null}
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {status === "Completed"
                ? "Service Completed Successfully"
                : status === "Cancelled"
                ? "Service Request Cancelled"
                : `Mechanic arriving in approx. ${etaMinutes} minutes`}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Real-time roadside assistance tracking. Monitor mechanic arrival, vehicle triage stage, contact partner, and view invoice updates.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button size="icon" variant="outline" onClick={() => refetchBooking()} title="Sync state">
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button asChild size="lg">
              <Link href="/booking">Create New Request</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:px-8">
        {/* Left Column: Live GPS Map */}
        <div className="space-y-6">
          <MockMap
            title={booking ? `Live GPS Route (${booking.serviceType})` : "Live Assistance Map"}
            eta={`${etaMinutes} min`}
            customerLocation={booking?.customerLocation}
            mechanicLocation={{
              coordinates: mechanicCoords || [77.6200, 12.9650],
              address: booking?.mechanicLocation?.address || "On the way to breakdown",
            }}
            mechanicName={mechanicName}
            status={status}
          />

          {/* Breakdown Location Card */}
          <Card>
            <CardHeader className="py-4">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" /> Breakdown Address
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-muted-foreground">
              <p className="font-medium text-foreground text-sm">
                {booking?.customerLocation?.address || "Indiranagar, Bengaluru, Karnataka 560038"}
              </p>
              {booking?.notes ? (
                <p className="mt-2 text-xs italic bg-muted/40 p-2 rounded border">
                  Note: &quot;{booking.notes}&quot;
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Cards */}
        <div className="space-y-6">
          {/* Card 1: Current Request & Partner */}
          <Card>
            <CardHeader>
              <CardTitle>Current Request</CardTitle>
              {isLoading ? (
                <Skeleton className="h-4 w-32" />
              ) : (
                <CardDescription>
                  {`${booking?.code || "RAA-24091"} • ${booking?.serviceType || "Roadside Assistance"}`}
                </CardDescription>
              )}
            </CardHeader>

            <CardContent className="space-y-4">
              {isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-16 rounded-lg" />
                  <Skeleton className="h-16 rounded-lg" />
                </div>
              ) : error && !booking ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-400/30 dark:bg-red-400/10">
                  <AlertCircle className="h-4 w-4 inline mr-1" />
                  {error}
                </div>
              ) : (
                <>
                  {/* Vehicle info */}
                  <div className="flex items-center gap-3 rounded-lg border bg-background p-4 shadow-sm">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-200">
                      <Car className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{vehicleName}</p>
                      <p className="text-xs text-muted-foreground">{vehiclePlate}</p>
                    </div>
                  </div>

                  {/* Mechanic info */}
                  <div className="flex items-center gap-3 rounded-lg border bg-background p-4 shadow-sm">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-green-50 text-green-700 dark:bg-green-400/10 dark:text-green-200">
                      <Wrench className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                        {mechanicName}
                        <ShieldCheck className="h-4 w-4 text-success shrink-0" />
                      </p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Star className="h-3.5 w-3.5 fill-current text-amber-500" />
                        {mechanicRating} rating • Verified Partner
                      </p>
                    </div>
                  </div>

                  {/* Contact Buttons */}
                  <div className="grid grid-cols-2 gap-3">
                    <Button asChild variant="outline">
                      <a href={`tel:${mechanicPhone}`}>
                        <PhoneCall className="h-4 w-4 mr-1 text-primary" aria-hidden="true" />
                        Call Partner
                      </a>
                    </Button>
                    <Button variant="outline" onClick={() => alert(`Messaging partner: ${mechanicPhone}`)}>
                      <MessageCircle className="h-4 w-4 mr-1 text-primary" aria-hidden="true" />
                      Chat
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Card 2: Status Timeline */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Status Timeline</CardTitle>
              <Badge variant="blue">{status}</Badge>
            </CardHeader>
            <CardContent>
              <StatusTimeline current={status} />
            </CardContent>
          </Card>

          {/* Card 3: Invoice & Rating */}
          <Card>
            <CardHeader>
              <CardTitle>Invoice Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border bg-background p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
                  <div>
                    <span className="text-sm font-semibold text-foreground">Estimated Total</span>
                    <p className="text-[11px] text-muted-foreground">Includes base triage &amp; distance fee</p>
                  </div>
                </div>
                <span className="text-base font-bold text-foreground">{formatCurrency(totalEstimate)}</span>
              </div>

              {status === "Completed" ? (
                <div className="rounded-lg border bg-green-50 p-4 text-center dark:bg-green-400/10">
                  <p className="text-xs font-semibold text-green-800 dark:text-green-200">Rate your service experience</p>
                  <div className="mt-2 flex justify-center gap-1 text-amber-400 cursor-pointer">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star key={index} className="h-6 w-6 hover:fill-current transition" aria-hidden="true" />
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}

export default function TrackingPage() {
  return (
    <ProtectedRoute allowedRoles={["customer", "mechanic", "admin"]}>
      <React.Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center p-8">
            <Skeleton className="h-96 w-full max-w-4xl rounded-2xl" />
          </div>
        }
      >
        <TrackingContent />
      </React.Suspense>
    </ProtectedRoute>
  );
}
