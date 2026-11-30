"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import {
  AlertCircle,
  BadgeCheck,
  Banknote,
  CheckCircle2,
  Clock3,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Star,
  ToggleLeft,
  Wrench,
  XCircle,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/dashboards/dashboard-shell";
import { MetricCard } from "@/components/dashboards/metric-card";
import { MockMap } from "@/components/dashboards/mock-map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { formatCurrency } from "@/lib/utils";
import type { ServiceStatus } from "@/types";

type BackendBooking = {
  _id: string;
  code: string;
  serviceType: string;
  status: ServiceStatus;
  customerLocation?: {
    address?: string;
    coordinates?: [number, number];
  };
  estimate?: {
    basePrice: number;
    distanceFee: number;
    total: number;
  };
  createdAt: string;
  customer?: {
    _id: string;
    name: string;
    email?: string | null;
    phone: string;
  };
  vehicle?: {
    _id: string;
    name: string;
    registrationNumber?: string;
    make?: string;
    model?: string;
  };
  mechanic?: {
    _id: string;
    businessName: string;
  };
};

type MechanicProfileData = {
  _id: string;
  businessName: string;
  availability: boolean;
  verificationStatus: "pending" | "verified" | "rejected";
  ratingAverage: number;
  ratingCount: number;
  completedJobs: number;
  earningsToday: number;
  totalEarnings: number;
};

export default function MechanicDashboardPage() {
  const [notification, setNotification] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [actionBookingId, setActionBookingId] = React.useState<string | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = React.useState(false);

  const triggerNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  // Fetch Mechanic Profile
  const {
    data: mechanicProfile,
    refetch: refetchProfile,
    isLoading: isLoadingProfile,
    isError: isProfileError,
  } = useQuery({
    queryKey: ["mechanic-profile"],
    queryFn: async () => {
      const { data } = await api.get("/mechanics/me");
      return data.mechanic as MechanicProfileData;
    },
  });

  const isOnline = mechanicProfile?.availability ?? false;

  // Toggle Online / Offline Status (PUT /api/mechanics/status)
  const handleToggleStatus = async (checked: boolean) => {
    setErrorMsg(null);
    setIsTogglingStatus(true);

    try {
      const { data } = await api.put("/mechanics/status", { availability: checked });
      if (data.success) {
        refetchProfile();
        triggerNotification(checked ? "Status set to ONLINE 🟢. You will receive new requests." : "Status set to OFFLINE 🔴.");
      }
    } catch (err) {
      console.error("Error updating mechanic status", err);
      setErrorMsg("Failed to update online status. Please try again.");
    } finally {
      setIsTogglingStatus(false);
    }
  };

  // Fetch Bookings for Mechanic (GET /api/booking/history) with auto-refresh every 4s
  const {
    data: bookings = [],
    isLoading: isLoadingBookings,
    isRefetching: isRefetchingBookings,
    refetch: refetchBookings,
  } = useQuery({
    queryKey: ["mechanic-bookings"],
    queryFn: async () => {
      const { data } = await api.get("/booking/history");
      return (data.bookings || []) as BackendBooking[];
    },
    refetchInterval: 4000,
  });

  // Filter Bookings into Queues
  const incomingRequests = bookings.filter(
    (b) => b.status === "Requested"
  );

  const activeJobs = bookings.filter((b) =>
    ["Accepted", "Mechanic On The Way", "Arrived", "Repair Started", "Payment Pending"].includes(b.status)
  );

  const completedJobs = bookings.filter((b) => b.status === "Completed");

  const currentActiveJob = activeJobs[0]; // Primary active job

  // Real-Time Socket Events for Dispatch Alerts
  React.useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleNewBooking = () => {
      triggerNotification("🚨 New roadside assistance request nearby!");
      refetchBookings();
    };

    const handleStatusUpdate = () => {
      refetchBookings();
      refetchProfile();
    };

    socket.on("new_booking", handleNewBooking);
    socket.on("status_update", handleStatusUpdate);

    return () => {
      socket.off("new_booking", handleNewBooking);
      socket.off("status_update", handleStatusUpdate);
    };
  }, [refetchBookings, refetchProfile]);

  // Live Location Updates Sent to Backend ONLY while Online with Active Job
  React.useEffect(() => {
    if (!isOnline || !currentActiveJob || ["Completed", "Cancelled"].includes(currentActiveJob.status)) {
      return;
    }

    const sendLocationUpdate = async () => {
      try {
        if (typeof window !== "undefined" && navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              api.put("/mechanics/location", {
                coordinates: [pos.coords.longitude, pos.coords.latitude],
                address: "Live GPS Location",
              }).catch(() => {});
            },
            () => {
              api.put("/mechanics/location", {
                coordinates: [77.6200, 12.9650],
                address: "Near Indiranagar, Bengaluru",
              }).catch(() => {});
            },
            { timeout: 5000 }
          );
        } else {
          await api.put("/mechanics/location", {
            coordinates: [77.6200, 12.9650],
            address: "Live Route Tracking",
          });
        }
      } catch {
        // Suppress location update errors
      }
    };

    sendLocationUpdate();
    const intervalId = setInterval(sendLocationUpdate, 8000);

    return () => clearInterval(intervalId);
  }, [isOnline, currentActiveJob]);


  // Accept Booking (PUT /api/booking/:id/status -> Accepted)
  const handleAcceptJob = async (bookingId: string) => {
    setErrorMsg(null);
    setActionBookingId(bookingId);

    try {
      const { data } = await api.put(`/booking/${bookingId}/status`, { status: "Accepted" });
      if (data.success) {
        triggerNotification(`Job ${data.booking?.code || ""} accepted successfully!`);
        refetchBookings();
        refetchProfile();
      }
    } catch (err: unknown) {
      console.error("Error accepting job", err);
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 403) {
          setErrorMsg("This request has already been accepted by another mechanic.");
        } else {
          setErrorMsg((err.response?.data as { message?: string })?.message || "Could not accept job.");
        }
      } else {
        setErrorMsg("Failed to accept job. Please try again.");
      }
      refetchBookings();
    } finally {
      setActionBookingId(null);
    }
  };

  // Reject Booking
  const handleRejectJob = async (bookingId: string) => {
    setErrorMsg(null);
    setActionBookingId(bookingId);
    try {
      await api.post(`/booking/${bookingId}/reject`);
      triggerNotification("Job request rejected and removed from your queue.");
      refetchBookings();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setErrorMsg((err.response?.data as { message?: string })?.message || "Could not reject this request.");
      } else {
        setErrorMsg("Could not reject this request. Please try again.");
      }
    } finally {
      setActionBookingId(null);
    }
  };

  // Advance Job Status
  const handleAdvanceStatus = async (bookingId: string, nextStatus: ServiceStatus) => {
    setErrorMsg(null);
    setActionBookingId(bookingId);

    try {
      const { data } = await api.put(`/booking/${bookingId}/status`, { status: nextStatus });
      if (data.success) {
        triggerNotification(`Status updated to "${nextStatus}"!`);
        refetchBookings();
        refetchProfile();
      }
    } catch (err) {
      console.error("Error updating status", err);
      setErrorMsg("Unable to update job status. Please try again.");
    } finally {
      setActionBookingId(null);
    }
  };

  // Helper for context-aware button label & next status
  const getNextStatusAction = (currentStatus: ServiceStatus): { nextStatus: ServiceStatus; label: string } | null => {
    switch (currentStatus) {
      case "Accepted":
        return { nextStatus: "Mechanic On The Way", label: "Start Journey" };
      case "Mechanic On The Way":
        return { nextStatus: "Arrived", label: "Mark Arrived at Breakdown" };
      case "Arrived":
        return { nextStatus: "Repair Started", label: "Start Repair Work" };
      case "Repair Started":
        return { nextStatus: "Completed", label: "Complete Job & Issue Invoice" };
      default:
        return null;
    }
  };

  return (
    <ProtectedRoute allowedRoles={["mechanic"]}>
      <DashboardShell
        title="Mechanic Dashboard"
        subtitle="Accept nearby requests, navigate to breakdown locations, update live repair status, and track earnings."
        role="Mechanic"
        icon={Wrench}
      >
        {notification ? (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 shadow-sm dark:border-green-400/30 dark:bg-green-400/10 dark:text-green-200">
            <CheckCircle2 className="h-5 w-5 text-success shrink-0" />
            <span>{notification}</span>
          </div>
        ) : null}

        {errorMsg ? (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : null}
        {isLoadingProfile ? (
          <div className="mb-6 rounded-lg border p-4 text-sm text-muted-foreground">Loading your mechanic profile...</div>
        ) : isProfileError ? (
          <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200">
            Unable to load your mechanic profile. Please refresh or contact support.
          </div>
        ) : mechanicProfile?.verificationStatus !== "verified" ? (
          <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
            {mechanicProfile?.verificationStatus === "rejected"
              ? "Your mechanic account was rejected. Contact support for next steps."
              : "Your mechanic account is awaiting admin verification. You cannot receive requests until it is approved."}
          </div>
        ) : null}

        {/* Top Metric Cards */}
        <div id="earnings" className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <MetricCard
            label="Pending Requests"
            value={String(incomingRequests.length)}
            icon={ToggleLeft}
            tone="amber"
          />
          <MetricCard
            label="Active Jobs"
            value={String(activeJobs.length)}
            icon={Clock3}
            tone="blue"
          />
          <MetricCard
            label="Completed Jobs"
            value={String(mechanicProfile?.completedJobs ?? completedJobs.length)}
            icon={BadgeCheck}
            tone="green"
          />
          <MetricCard
            label="Today's Earnings"
            value={formatCurrency(mechanicProfile?.earningsToday ?? 28450)}
            icon={Banknote}
            tone="green"
          />
          <MetricCard
            label="Average Rating"
            value={`${mechanicProfile?.ratingAverage ?? 4.96} ★`}
            icon={Star}
            tone="amber"
          />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          {/* Left Column: Online Status & Incoming Queue */}
          <aside className="space-y-6">
            {/* Availability Toggle */}
            <Card id="availability" className={isOnline ? "border-green-200 dark:border-green-400/30" : "border-red-200 dark:border-red-400/30"}>
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    Availability Status
                  </CardTitle>
                  <CardDescription>Controls whether customer emergency requests appear in your queue.</CardDescription>
                </div>
                <Switch
                  checked={isOnline}
                  disabled={isTogglingStatus || mechanicProfile?.verificationStatus !== "verified"}
                  onCheckedChange={handleToggleStatus}
                  aria-label="Toggle availability"
                />
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`h-3 w-3 rounded-full ${isOnline ? "bg-green-500 animate-pulse" : "bg-red-500"}`} />
                  <span className="font-bold text-foreground">{isOnline ? "ONLINE 🟢" : "OFFLINE 🔴"}</span>
                </div>
                <Badge variant={isOnline ? "green" : "red"}>
                  {isOnline ? "Receiving Requests" : "Offline"}
                </Badge>
              </CardContent>
            </Card>

            {!isOnline ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
                You are currently offline. Switch to <strong>ONLINE</strong> above to receive new roadside assistance requests.
              </div>
            ) : null}

            {/* Incoming Requests Queue */}
            <Card id="requests">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    Incoming Requests ({incomingRequests.length})
                  </CardTitle>
                  <CardDescription>Accept or reject nearby emergency jobs.</CardDescription>
                </div>
                <Button size="icon" variant="ghost" title="Refresh queue" onClick={() => refetchBookings()} disabled={isRefetchingBookings}>
                  <RefreshCw className={`h-4 w-4 ${isRefetchingBookings ? "animate-spin" : ""}`} />
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {isLoadingBookings ? (
                  Array.from({ length: 2 }).map((_, idx) => <Skeleton key={idx} className="h-28 rounded-lg" />)
                ) : incomingRequests.length === 0 ? (
                  <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
                    <CheckCircle2 className="mx-auto h-6 w-6 text-success" />
                    <p className="mt-2 font-medium text-foreground">No pending requests right now.</p>
                    <p className="mt-1">New requests from nearby customers will appear here automatically.</p>
                  </div>
                ) : (
                  incomingRequests.map((req) => {
                    const isProcessing = actionBookingId === req._id;
                    const custName = req.customer?.name || "Customer";
                    const vehName = req.vehicle?.name || "Vehicle";
                    const regNo = req.vehicle?.registrationNumber || "";
                    const price = req.estimate?.total || 799;

                    return (
                      <div key={req._id} className="rounded-lg border bg-card p-4 shadow-sm transition hover:border-primary/50">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-foreground">{req.serviceType}</p>
                              <Badge variant="amber">{req.code}</Badge>
                            </div>
                            <p className="mt-1 text-xs font-medium text-foreground">{custName} • {vehName} {regNo ? `(${regNo})` : ""}</p>
                            <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-primary shrink-0" />
                              {req.customerLocation?.address || "Indiranagar, Bengaluru"}
                            </p>
                          </div>
                          <Badge variant="blue">Emergency</Badge>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t pt-3">
                          <span className="text-sm font-bold text-foreground">{formatCurrency(price)}</span>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRejectJob(req._id)}
                              disabled={isProcessing}
                              title="Reject request"
                            >
                              <XCircle className="h-4 w-4 mr-1 text-danger" /> Reject
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => handleAcceptJob(req._id)}
                              disabled={isProcessing}
                            >
                              {isProcessing ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <>
                                  <CheckCircle2 className="h-4 w-4 mr-1" /> Accept
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* Ratings & Profile Summary */}
            <Card>
              <CardHeader>
                <CardTitle>Rating & Quality Signals</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center gap-4">
                <div className="grid h-16 w-16 place-items-center rounded-xl bg-amber-500/10 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                  {mechanicProfile?.ratingAverage ?? 4.96}
                </div>
                <div>
                  <div className="flex text-amber-400">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star key={index} className="h-4 w-4 fill-current" aria-hidden="true" />
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Based on <strong>{mechanicProfile?.completedJobs ?? 1240}</strong> completed roadside assistance jobs
                  </p>
                  <p className="text-xs font-medium text-success mt-0.5">✓ Top Rated Verified Partner</p>
                </div>
              </CardContent>
            </Card>
          </aside>

          {/* Right Column: Active Job & Status Stepper */}
          <div className="space-y-6">
            {/* Active Job Card */}
            <Card id="jobs" className="border-blue-200 bg-card shadow-lg dark:border-blue-400/30">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <Badge variant="blue">Active Job</Badge>
                  <CardTitle className="mt-2 text-xl font-bold">
                    {currentActiveJob ? currentActiveJob.serviceType : "No Active Job"}
                  </CardTitle>
                  <CardDescription>
                    {currentActiveJob
                      ? `Request Code: ${currentActiveJob.code}`
                      : "Accept an incoming request to start a live repair job."}
                  </CardDescription>
                </div>
                {currentActiveJob ? (
                  <Badge variant="green" className="text-xs uppercase">
                    {currentActiveJob.status}
                  </Badge>
                ) : null}
              </CardHeader>

              <CardContent className="space-y-4">
                {currentActiveJob ? (
                  <>
                    <div className="grid gap-3 rounded-lg border bg-muted/30 p-4 text-xs sm:grid-cols-2">
                      <div>
                        <p className="text-muted-foreground">Customer</p>
                        <p className="font-semibold text-foreground text-sm">{currentActiveJob.customer?.name || "Customer"}</p>
                        {currentActiveJob.customer?.phone ? (
                          <p className="mt-1 flex items-center gap-1 text-primary">
                            <Phone className="h-3 w-3" /> {currentActiveJob.customer.phone}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <p className="text-muted-foreground">Vehicle</p>
                        <p className="font-semibold text-foreground text-sm">{currentActiveJob.vehicle?.name || "Vehicle"}</p>
                        {currentActiveJob.vehicle?.registrationNumber ? (
                          <p className="text-muted-foreground">Plate: {currentActiveJob.vehicle.registrationNumber}</p>
                        ) : null}
                      </div>

                      <div className="sm:col-span-2 border-t pt-2 mt-1">
                        <p className="text-muted-foreground">Breakdown Location</p>
                        <p className="font-medium text-foreground flex items-center gap-1 mt-0.5">
                          <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                          {currentActiveJob.customerLocation?.address || "Indiranagar, Bengaluru"}
                        </p>
                      </div>
                    </div>

                    {/* Context-Aware Action Button */}
                    {(() => {
                      const action = getNextStatusAction(currentActiveJob.status);
                      const isProcessing = actionBookingId === currentActiveJob._id;

                      if (!action) {
                        return (
                          <div className="rounded-lg bg-green-50 p-3 text-center text-xs font-semibold text-green-800 dark:bg-green-400/10 dark:text-green-200">
                            ✓ Job Completed & Invoice Issued
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-2">
                          <Button
                            size="lg"
                            className="w-full text-sm font-semibold"
                            disabled={isProcessing}
                            onClick={() => handleAdvanceStatus(currentActiveJob._id, action.nextStatus)}
                          >
                            {isProcessing ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Updating Status...
                              </>
                            ) : (
                              <>
                                <Navigation className="mr-2 h-4 w-4" />
                                {action.label}
                              </>
                            )}
                          </Button>
                          <div className="flex justify-between items-center text-[11px] text-muted-foreground px-1">
                            <span>Next: {action.nextStatus}</span>
                            <button
                              type="button"
                              className="text-danger hover:underline"
                              onClick={() => handleAdvanceStatus(currentActiveJob._id, "Cancelled")}
                            >
                              Cancel Job
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </>
                ) : (
                  <div className="rounded-lg border border-dashed p-8 text-center text-xs text-muted-foreground">
                    <Navigation className="mx-auto h-8 w-8 text-muted-foreground" />
                    <p className="mt-2 font-semibold text-foreground">Ready for new dispatch</p>
                    <p className="mt-1">When you accept an incoming request, customer details and GPS navigation will appear here.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Live Navigation Map */}
            <MockMap
              title={currentActiveJob ? `Live Route to ${currentActiveJob.customer?.name || "Customer"}` : "Navigation View"}
              eta={currentActiveJob ? "8 min" : "14 min"}
            />

            {/* Completed Job History */}
            <Card id="history">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>Job History</CardTitle>
                  <CardDescription>Archive of completed roadside assistance jobs.</CardDescription>
                </div>
                <Badge variant="green">{completedJobs.length} Completed</Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                {completedJobs.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">No completed jobs yet in this session.</p>
                ) : (
                  completedJobs.map((b) => (
                    <div key={b._id} className="flex items-center justify-between rounded-lg border p-3 text-xs">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{b.serviceType}</span>
                          <Badge variant="green">Completed</Badge>
                        </div>
                        <p className="text-muted-foreground mt-0.5">
                          {b.code} • {b.customer?.name || "Customer"} • {new Date(b.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="font-bold text-foreground">{formatCurrency(b.estimate?.total || 799)}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </DashboardShell>
    </ProtectedRoute>
  );
}
