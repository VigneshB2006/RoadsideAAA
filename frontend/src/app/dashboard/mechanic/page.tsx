"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { AlertCircle, Banknote, CheckCircle2, Loader2, MapPin, Navigation, Phone, RefreshCw, Wrench, XCircle } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/dashboards/dashboard-shell";
import { MockMap } from "@/components/dashboards/mock-map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { formatCurrency } from "@/lib/utils";
import type { ServiceStatus } from "@/types";

type MechanicBooking = {
  _id: string;
  code: string;
  status: ServiceStatus;
  serviceType: string;
  problemCategory?: string;
  faultDescription?: string;
  vehicleType?: string;
  vehicleName?: string;
  registrationNumber?: string;
  customerPhone?: string;
  customerLocation?: { address?: string; coordinates?: [number, number] };
  mechanicLocation?: { address?: string; coordinates?: [number, number]; updatedAt?: string };
  approximateDistanceKm?: number | null;
  approximateAmount?: number | null;
  estimate?: { total?: number; approximate?: boolean; distanceKm?: number };
  createdAt: string;
  customer?: { name?: string; phone?: string };
  vehicle?: { name?: string; type?: string; registrationNumber?: string };
};

type MechanicProfile = {
  _id: string;
  availability: boolean;
  verificationStatus: "pending" | "verified" | "rejected";
  currentLocation?: { coordinates?: [number, number]; address?: string };
};

type EarningsData = {
  completedJobs: number;
  totalEarnings: number;
  jobs: Array<{
    bookingId: string;
    code: string;
    bookingDate: string;
    earnings: number | null;
    paymentStatus: string;
  }>;
};

function isPending(status: ServiceStatus) {
  return status === "Waiting for mechanic" || status === "Requested";
}

function getNextAction(status: ServiceStatus): { label: string; nextStatus: ServiceStatus } | null {
  switch (status) {
    case "Mechanic accepted": return { label: "Start travelling", nextStatus: "Mechanic travelling" };
    case "Mechanic travelling": return { label: "Arrived", nextStatus: "Mechanic arrived" };
    case "Mechanic arrived": return { label: "Start work", nextStatus: "Work in progress" };
    case "Work in progress": return { label: "Complete work", nextStatus: "Work completed" };
    case "Accepted": return { label: "Start travelling", nextStatus: "Mechanic On The Way" };
    case "Mechanic On The Way": return { label: "Arrived", nextStatus: "Arrived" };
    case "Arrived": return { label: "Start work", nextStatus: "Repair Started" };
    case "Repair Started": return { label: "Complete work", nextStatus: "Completed" };
    default: return null;
  }
}

function errorText(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    return (error.response?.data as { message?: string } | undefined)?.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

export default function MechanicDashboardPage() {
  const [notice, setNotice] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [actionBookingId, setActionBookingId] = React.useState<string | null>(null);
  const [isToggling, setIsToggling] = React.useState(false);
  const [gpsCoordinates, setGpsCoordinates] = React.useState<[number, number] | null>(null);
  const [finalServiceAmount, setFinalServiceAmount] = React.useState("");
  const notificationTimeout = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = React.useCallback((message: string) => {
    setNotice(message);
    if (notificationTimeout.current) clearTimeout(notificationTimeout.current);
    notificationTimeout.current = setTimeout(() => setNotice(null), 4500);
  }, []);

  const profileQuery = useQuery({
    queryKey: ["mechanic-profile"],
    queryFn: async () => {
      const { data } = await api.get("/mechanics/me");
      if (!data.success || !data.mechanic) throw new Error(data.message || "Unable to load mechanic profile.");
      return data.mechanic as MechanicProfile;
    },
  });

  const isOnline = profileQuery.data?.availability ?? false;
  const bookingsQuery = useQuery({
    queryKey: ["mechanic-bookings"],
    queryFn: async () => {
      const { data } = await api.get("/booking/history");
      if (!data.success || !Array.isArray(data.bookings)) throw new Error(data.message || "Unable to load orders.");
      return data.bookings as MechanicBooking[];
    },
    enabled: Boolean(profileQuery.data),
    refetchInterval: 5000,
  });
  const earningsQuery = useQuery({
    queryKey: ["mechanic-earnings"],
    queryFn: async () => {
      const { data } = await api.get("/mechanics/earnings");
      if (!data.success || !data.earnings) throw new Error(data.message || "Unable to load earnings.");
      return data.earnings as EarningsData;
    },
    enabled: Boolean(profileQuery.data),
  });
  const { refetch: refetchBookings } = bookingsQuery;
  const { refetch: refetchEarnings } = earningsQuery;
  const profile = profileQuery.data;
  const verificationStatus = profile?.verificationStatus;
  const lastLocationUpdate = React.useRef(0);

  const bookings = bookingsQuery.data || [];
  const incomingOrders = isOnline ? bookings.filter((booking) => isPending(booking.status)) : [];
  const activeOrders = bookings.filter((booking) => [
    "Mechanic accepted", "Mechanic travelling", "Mechanic arrived", "Work in progress",
    "Accepted", "Mechanic On The Way", "Arrived", "Repair Started",
  ].includes(booking.status));

  React.useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const refresh = () => {
      void refetchBookings();
      void refetchEarnings();
    };
    socket.on("new_booking", refresh);
    socket.on("status_update", refresh);
    return () => {
      socket.off("new_booking", refresh);
      socket.off("status_update", refresh);
    };
  }, [refetchBookings, refetchEarnings]);

  React.useEffect(() => {
    if (!isOnline || verificationStatus !== "verified") {
      setGpsCoordinates(null);
      return;
    }
    if (!navigator.geolocation) {
      setErrorMessage("This browser cannot share GPS location. Distance estimates will be unavailable.");
      return;
    }

    let active = true;
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const coordinates: [number, number] = [coords.longitude, coords.latitude];
        setGpsCoordinates(coordinates);
        if (Date.now() - lastLocationUpdate.current < 8000) return;
        lastLocationUpdate.current = Date.now();
        api.put("/mechanics/location", { coordinates }).catch((error: unknown) => {
          if (active) setErrorMessage(errorText(error, "Could not update your location."));
        });
      },
      () => {
        if (active) setErrorMessage("GPS permission is unavailable. You can stay online, but distances and estimates may be unavailable.");
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 },
    );
    return () => {
      active = false;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [isOnline, verificationStatus]);

  React.useEffect(() => () => {
    if (notificationTimeout.current) clearTimeout(notificationTimeout.current);
  }, []);

  const updateAvailability = async (availability: boolean) => {
    setErrorMessage(null);
    setIsToggling(true);
    try {
      await api.put("/mechanics/status", { availability });
      await Promise.all([profileQuery.refetch(), bookingsQuery.refetch()]);
      notify(availability ? "You are online and can receive nearby orders." : "You are offline and will not receive new orders.");
    } catch (error: unknown) {
      setErrorMessage(errorText(error, "Could not update online status."));
    } finally {
      setIsToggling(false);
    }
  };

  const updateBooking = async (bookingId: string, status: ServiceStatus, serviceAmount?: number) => {
    setErrorMessage(null);
    setActionBookingId(bookingId);
    try {
      await api.put(`/booking/${bookingId}/status`, {
        status,
        ...(serviceAmount !== undefined ? { finalServiceAmount: serviceAmount } : {}),
      });
      await Promise.all([bookingsQuery.refetch(), earningsQuery.refetch()]);
      if (status === "Work completed" || status === "Completed") setFinalServiceAmount("");
      notify(status === "Work completed" || status === "Completed" ? "Work completed. The booking is now marked complete." : `Order updated: ${status}.`);
    } catch (error: unknown) {
      setErrorMessage(errorText(error, "Unable to update this order."));
      void bookingsQuery.refetch();
    } finally {
      setActionBookingId(null);
    }
  };

  const rejectOrder = async (bookingId: string) => {
    setErrorMessage(null);
    setActionBookingId(bookingId);
    try {
      await api.post(`/booking/${bookingId}/reject`);
      await bookingsQuery.refetch();
      notify("Order rejected.");
    } catch (error: unknown) {
      setErrorMessage(errorText(error, "Unable to reject this order."));
    } finally {
      setActionBookingId(null);
    }
  };

  const acceptOrder = (booking: MechanicBooking) => updateBooking(
    booking._id,
    booking.status === "Requested" ? "Accepted" : "Mechanic accepted",
  );

  const earnings = earningsQuery.data;
  const activeOrder = activeOrders[0];
  const activeLocation = activeOrder?.mechanicLocation?.coordinates || gpsCoordinates || profile?.currentLocation?.coordinates;
  const finalServiceAmountNumber = Number(finalServiceAmount);
  const canSubmitFinalAmount = finalServiceAmount.trim() !== "" &&
    Number.isFinite(finalServiceAmountNumber) &&
    finalServiceAmountNumber >= 0;

  return (
    <ProtectedRoute allowedRoles={["mechanic"]}>
      <DashboardShell
        title="Mechanic Dashboard"
        subtitle="Manage nearby orders and review your completed job earnings."
        role="Mechanic"
        icon={Wrench}
      >
        <div className="space-y-5">
          {notice ? <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p> : null}
          {errorMessage ? (
            <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{errorMessage}
            </p>
          ) : null}
          {profile?.verificationStatus !== "verified" && !profileQuery.isLoading ? (
            <p role={profileQuery.isError ? "alert" : undefined} className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              {profileQuery.isError
                ? errorText(profileQuery.error, "Unable to load mechanic profile.")
                : "Your mechanic profile must be verified before going online or receiving orders."}
            </p>
          ) : null}

          <Card className="border-blue-200">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="font-semibold">Online status</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isOnline ? "You are receiving nearby requests." : "You will not receive new requests while offline."}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={isOnline ? "green" : "neutral"}>{isOnline ? "Online" : "Offline"}</Badge>
                <Switch
                  checked={isOnline}
                  disabled={isToggling || profile?.verificationStatus !== "verified"}
                  onCheckedChange={updateAvailability}
                  aria-label="Toggle online status"
                />
              </div>
            </CardContent>
          </Card>

          <section id="orders" className="scroll-mt-24 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold">Orders</h2>
                <p className="text-sm text-muted-foreground">Nearby requests and jobs assigned to you.</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => void bookingsQuery.refetch()} disabled={bookingsQuery.isFetching}>
                <RefreshCw className={`mr-2 h-4 w-4 ${bookingsQuery.isFetching ? "animate-spin" : ""}`} />Refresh
              </Button>
            </div>

            {bookingsQuery.isError ? (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                <p>{errorText(bookingsQuery.error, "Unable to load orders.")}</p>
                <Button size="sm" variant="outline" className="mt-3" onClick={() => void bookingsQuery.refetch()}>Retry</Button>
              </div>
            ) : null}

            {activeOrder ? (
              <Card className="border-blue-200 shadow-sm">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle>{activeOrder.code} · {activeOrder.status}</CardTitle>
                    <Badge variant="blue">{activeOrder.problemCategory || activeOrder.serviceType}</Badge>
                  </div>
                  <CardDescription>{activeOrder.faultDescription || activeOrder.serviceType}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 rounded-lg border bg-blue-50/40 p-4 text-sm sm:grid-cols-2">
                    <div><p className="text-xs text-muted-foreground">Customer</p><p className="mt-1 font-medium">{activeOrder.customer?.name || "Customer"}</p></div>
                    <div>
                      <p className="text-xs text-muted-foreground">Contact</p>
                      {activeOrder.customerPhone || activeOrder.customer?.phone
                        ? <a href={`tel:${activeOrder.customerPhone || activeOrder.customer?.phone}`} className="mt-1 flex items-center gap-1 font-medium text-primary"><Phone className="h-4 w-4" />{activeOrder.customerPhone || activeOrder.customer?.phone}</a>
                        : <p className="mt-1 text-muted-foreground">Not provided</p>}
                    </div>
                    <div><p className="text-xs text-muted-foreground">Vehicle</p><p className="mt-1 font-medium">{activeOrder.vehicleName || activeOrder.vehicle?.name || "Vehicle"} · {activeOrder.vehicleType || activeOrder.vehicle?.type || "Type unavailable"}</p></div>
                    <div><p className="text-xs text-muted-foreground">Registration</p><p className="mt-1 font-medium">{activeOrder.registrationNumber || activeOrder.vehicle?.registrationNumber || "Not provided"}</p></div>
                    <div className="sm:col-span-2"><p className="text-xs text-muted-foreground">Customer location</p><p className="mt-1 flex items-start gap-2 font-medium"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{activeOrder.customerLocation?.address || "Address unavailable"}</p></div>
                  </div>
                  {getNextAction(activeOrder.status) ? (
                    ["Work completed", "Completed"].includes(getNextAction(activeOrder.status)!.nextStatus) ? (
                      <div className="max-w-md space-y-2 rounded-lg border border-blue-100 bg-blue-50/50 p-4">
                        <label htmlFor={`final-service-amount-${activeOrder._id}`} className="text-sm font-semibold">
                          Final service amount (INR)
                        </label>
                        <Input
                          id={`final-service-amount-${activeOrder._id}`}
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={finalServiceAmount}
                          onChange={(event) => setFinalServiceAmount(event.target.value)}
                          placeholder="Enter the agreed final amount"
                        />
                        <p className="text-xs text-muted-foreground">
                          Enter the actual amount for this completed job. The earlier estimate is not used as earnings.
                        </p>
                        <Button
                          className="w-full sm:w-auto"
                          disabled={actionBookingId === activeOrder._id || !canSubmitFinalAmount}
                          onClick={() => void updateBooking(
                            activeOrder._id,
                            getNextAction(activeOrder.status)!.nextStatus,
                            finalServiceAmountNumber,
                          )}
                        >
                          {actionBookingId === activeOrder._id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                          Complete work
                        </Button>
                      </div>
                    ) : (
                      <Button className="w-full sm:w-auto" disabled={actionBookingId === activeOrder._id} onClick={() => void updateBooking(activeOrder._id, getNextAction(activeOrder.status)!.nextStatus)}>
                        {actionBookingId === activeOrder._id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Navigation className="mr-2 h-4 w-4" />}
                        {getNextAction(activeOrder.status)!.label}
                      </Button>
                    )
                  ) : <p className="flex items-center gap-2 text-sm font-medium text-green-700"><CheckCircle2 className="h-4 w-4" />Booking completed</p>}
                  <MockMap
                    title="Customer location and mechanic tracking"
                    customerLocation={activeOrder.customerLocation}
                    mechanicLocation={activeLocation ? { coordinates: activeLocation } : activeOrder.mechanicLocation}
                    mechanicName="Your location"
                    status={activeOrder.status}
                    compact
                  />
                </CardContent>
              </Card>
            ) : null}

            {!isOnline ? (
              <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">Go online to receive nearby orders. Assigned jobs remain available here.</CardContent></Card>
            ) : incomingOrders.length === 0 && !activeOrder ? (
              <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">{bookingsQuery.isLoading ? "Loading orders…" : "No nearby orders are available right now."}</CardContent></Card>
            ) : null}

            {incomingOrders.map((order) => {
              const isProcessing = actionBookingId === order._id;
              return (
                <Card key={order._id}>
                  <CardContent className="space-y-4 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold">{order.vehicleName || order.vehicle?.name || "Vehicle"} · {order.vehicleType || order.vehicle?.type || "Type unavailable"}</h3>
                          <Badge variant="blue">{order.problemCategory || order.serviceType}</Badge>
                        </div>
                        <p className="mt-2 text-sm text-muted-foreground">{order.faultDescription || "No fault description provided."}</p>
                        <p className="mt-2 flex items-start gap-2 text-sm"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{order.customerLocation?.address || "Address unavailable"}</p>
                      </div>
                      <Badge variant="neutral">{order.code}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-x-6 gap-y-2 border-t pt-3 text-sm">
                      <span className="flex items-center gap-2"><Navigation className="h-4 w-4 text-primary" />Approx. distance: {order.approximateDistanceKm == null ? "Unavailable" : `${order.approximateDistanceKm} km`}</span>
                      <span className="flex items-center gap-2 font-semibold"><Banknote className="h-4 w-4 text-primary" />Approx. assistance amount: {order.approximateAmount == null ? "Unavailable" : formatCurrency(order.approximateAmount)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">Approximate only. No charge is collected automatically. Distance and amount are unavailable when location coordinates are missing.</p>
                    <div className="flex gap-2">
                      <Button variant="outline" disabled={isProcessing} onClick={() => void rejectOrder(order._id)}>
                        {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />}Reject
                      </Button>
                      <Button disabled={isProcessing} onClick={() => void acceptOrder(order)}>
                        {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}Accept
                      </Button>
                    </div>
                    {order.approximateAmount == null ? <p role="note" className="text-xs text-amber-700">A mechanic location and customer coordinates are required to calculate an estimate before accepting.</p> : null}
                  </CardContent>
                </Card>
              );
            })}
          </section>

          <section id="earnings" className="scroll-mt-24 space-y-4">
            <div>
              <h2 className="text-xl font-semibold">Earnings</h2>
              <p className="text-sm text-muted-foreground">Completed work and payment status.</p>
            </div>
            {earningsQuery.isLoading ? <Skeleton className="h-24 rounded-lg" /> : earningsQuery.isError ? (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorText(earningsQuery.error, "Unable to load earnings.")}</p>
            ) : (
              <>
                <Card>
                  <CardContent className="grid gap-3 py-4 sm:grid-cols-2">
                    <div><p className="text-xs text-muted-foreground">Completed jobs</p><p className="mt-1 text-xl font-semibold">{earnings?.completedJobs ?? 0}</p></div>
                    <div><p className="text-xs text-muted-foreground">Total recorded earnings</p><p className="mt-1 text-xl font-semibold">{formatCurrency(earnings?.totalEarnings ?? 0)}</p></div>
                  </CardContent>
                </Card>
                {earnings?.jobs.length ? earnings.jobs.map((job) => (
                  <div key={job.bookingId} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm">
                    <div>
                      <p className="font-medium">{job.code}</p>
                      <p className="mt-1 text-xs text-muted-foreground">Booking date: {new Date(job.bookingDate).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{job.earnings === null ? "Unavailable" : formatCurrency(job.earnings)}</p>
                      <p className="mt-1 text-xs capitalize text-muted-foreground">Payment: {job.paymentStatus}</p>
                    </div>
                  </div>
                )) : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Completed job earnings will appear here.</p>}
              </>
            )}
          </section>
        </div>
      </DashboardShell>
    </ProtectedRoute>
  );
}
