"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Car,
  CheckCircle2,
  Clock3,
  Edit,
  LocateFixed,
  Plus,
  ShieldAlert,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/dashboards/dashboard-shell";
import { DeleteVehicleModal } from "@/components/dashboards/delete-vehicle-modal";
import { MetricCard } from "@/components/dashboards/metric-card";
import { MockMap } from "@/components/dashboards/mock-map";
import { VehicleModal } from "@/components/dashboards/vehicle-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { bookingRequests, mechanics } from "@/lib/data";
import { formatCurrency } from "@/lib/utils";
import type { ServiceStatus, Vehicle } from "@/types";

async function getCustomerDashboard() {
  await new Promise((resolve) => setTimeout(resolve, 200));
  return {
    bookings: bookingRequests,
    mechanics,
    notifications: [
      "Arjun accepted RAA-24091",
      "Battery health scan included",
      "Invoice RAA-23972 paid",
      "Referral credit unlocked",
    ],
  };
}

type CustomerBookingDisplayItem = {
  _id?: string;
  id?: string;
  code?: string;
  serviceType?: string;
  service?: string;
  status: ServiceStatus;
  vehicle?: { name?: string } | string;
  customerLocation?: { address?: string };
  location?: string;
  estimate?: { total: number };
  price?: number;
};

export default function CustomerDashboardPage() {
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingVehicle, setEditingVehicle] = React.useState<Vehicle | null>(null);
  const [deletingVehicle, setDeletingVehicle] = React.useState<Vehicle | null>(null);
  const [notification, setNotification] = React.useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["customer-dashboard"],
    queryFn: getCustomerDashboard,
  });

  const {
    data: vehicles = [],
    isLoading: isLoadingVehicles,
    refetch: refetchVehicles,
    error: vehicleError,
  } = useQuery({
    queryKey: ["vehicles"],
    queryFn: async () => {
      const { data } = await api.get("/vehicles");
      return (data.vehicles || []) as Vehicle[];
    },
  });

  const {
    data: realBookings = [],
    isLoading: isLoadingRealBookings,
  } = useQuery({
    queryKey: ["customer-bookings"],
    queryFn: async () => {
      try {
        const { data } = await api.get("/booking/history");
        return (data.bookings || []) as CustomerBookingDisplayItem[];
      } catch {
        return [];
      }
    },
  });

  const displayBookings: CustomerBookingDisplayItem[] =
    realBookings.length > 0 ? realBookings : (data?.bookings as unknown as CustomerBookingDisplayItem[]) || [];

  const triggerNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  const handleAddClick = () => {
    setEditingVehicle(null);
    setIsModalOpen(true);
  };

  const handleEditClick = (v: Vehicle) => {
    setEditingVehicle(v);
    setIsModalOpen(true);
  };

  const handleDeleteClick = (v: Vehicle) => {
    setDeletingVehicle(v);
  };

  return (
    <ProtectedRoute allowedRoles={["customer"]}>
      <DashboardShell
        title="Customer Dashboard"
        subtitle="Manage vehicles, request emergency help, track live service, review invoices, and keep complete vehicle history."
        role="Customer"
        icon={Car}
        ctaHref="/booking"
        ctaLabel="Emergency Booking"
      >
        {notification ? (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 shadow-sm dark:border-green-400/30 dark:bg-green-400/10 dark:text-green-200">
            <CheckCircle2 className="h-5 w-5 text-success shrink-0" />
            <span>{notification}</span>
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <MetricCard label="Saved Vehicles" value={String(vehicles.length)} icon={Car} tone="blue" />
          <MetricCard label="Active Requests" value={String(displayBookings.filter((b) => b.status !== "Completed" && b.status !== "Cancelled").length)} icon={LocateFixed} tone="amber" />
          <MetricCard label="Completed Jobs" value={String(displayBookings.filter((b) => b.status === "Completed").length || 14)} icon={Clock3} tone="green" />
          <MetricCard label="Support Status" value="24/7 Priority" icon={ShieldAlert} tone="red" />
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            <Card id="vehicles">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>Saved Vehicles</CardTitle>
                  <CardDescription>Vehicles assigned to your profile for single-tap roadside requests.</CardDescription>
                </div>
                <Button size="sm" onClick={handleAddClick}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Vehicle
                </Button>
              </CardHeader>
              <CardContent>
                {isLoadingVehicles ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {Array.from({ length: 2 }).map((_, index) => (
                      <Skeleton key={index} className="h-36 rounded-lg" />
                    ))}
                  </div>
                ) : vehicleError ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200">
                    Failed to load vehicles from server. Please check your connection.
                  </div>
                ) : vehicles.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-8 text-center">
                    <span className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
                      <Car className="h-6 w-6" />
                    </span>
                    <h4 className="mt-3 text-sm font-semibold text-foreground">No vehicles added yet</h4>
                    <p className="mt-1 text-xs text-muted-foreground max-w-sm">
                      Add your car, bike, or SUV to request fast emergency roadside assistance and towing.
                    </p>
                    <Button size="sm" className="mt-4" onClick={handleAddClick}>
                      <Plus className="mr-1 h-4 w-4" /> Add Your First Vehicle
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {vehicles.map((v) => {
                      const regNo = v.registrationNumber || v.plate || "N/A";
                      const health = v.healthScore ?? v.health ?? 88;
                      const fuel = v.fuelType ? v.fuelType.toUpperCase() : null;
                      const typeLabel = v.type ? v.type.toUpperCase() : "CAR";

                      return (
                        <div key={v._id || regNo} className="relative flex flex-col justify-between rounded-lg border bg-card p-4 shadow-sm transition hover:border-primary/50">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-semibold text-foreground">{v.name}</p>
                                {v.make || v.model ? (
                                  <p className="text-xs text-muted-foreground">
                                    {[v.make, v.model, v.year].filter(Boolean).join(" • ")}
                                  </p>
                                ) : null}
                              </div>
                              <Badge variant="blue">{regNo}</Badge>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              <Badge variant="neutral" className="text-[10px]">
                                {typeLabel}
                              </Badge>
                              {fuel ? (
                                <Badge variant="green" className="text-[10px]">
                                  {fuel}
                                </Badge>
                              ) : null}
                            </div>
                          </div>

                          <div className="mt-4 border-t pt-3 flex items-center justify-between">
                            <div className="text-xs text-muted-foreground">
                              <span>Health Score: <strong className="text-foreground">{health}%</strong></span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                title="Edit Vehicle"
                                onClick={() => handleEditClick(v)}
                              >
                                <Edit className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground hover:text-danger"
                                title="Delete Vehicle"
                                onClick={() => handleDeleteClick(v)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card id="bookings">
              <CardHeader>
                <CardTitle>Recent Service Requests</CardTitle>
                <CardDescription>Live timeline and archive of your roadside requests.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {isLoading || isLoadingRealBookings
                    ? Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-16 rounded-lg" />)
                    : displayBookings.map((item: CustomerBookingDisplayItem) => {
                        const bookingId = item._id || item.id;
                        const serviceTitle = item.serviceType || item.service;
                        const statusLabel = item.status;
                        const vehicleLabel =
                          typeof item.vehicle === "object"
                            ? item.vehicle?.name || "Vehicle"
                            : typeof item.vehicle === "string"
                            ? item.vehicle
                            : "Vehicle";
                        const locationLabel = item.customerLocation?.address || item.location || "Indiranagar, Bengaluru";
                        const priceVal = item.estimate?.total || item.price || 799;

                        return (
                          <div key={bookingId} className="flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-foreground">{serviceTitle}</span>
                                <Badge variant={statusLabel === "Completed" ? "green" : statusLabel === "Cancelled" ? "red" : "amber"}>{statusLabel}</Badge>
                              </div>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {item.code ? `${item.code} • ` : ""}{vehicleLabel} • {locationLabel}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 sm:justify-end">
                              <span className="text-sm font-semibold text-foreground">{formatCurrency(priceVal)}</span>
                              <Button asChild size="sm" variant="outline">
                                <Link href={`/tracking${bookingId ? `?id=${bookingId}` : ""}`}>Track</Link>
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Nearby Mechanics Map</CardTitle>
                <CardDescription>Live GPS view of available partners in your area.</CardDescription>
              </CardHeader>
              <CardContent>
                <MockMap title="Bengaluru South Zone" eta="8-18 min" />
              </CardContent>
            </Card>
          </div>

          <aside className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Favorite Mechanics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {isLoading
                  ? Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-14 rounded-lg" />)
                  : data?.mechanics.map((m) => (
                      <div key={m.name} className="flex items-center justify-between rounded-lg border p-3">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{m.name}</p>
                          <p className="text-xs text-muted-foreground">{m.speciality}</p>
                        </div>
                        <div className="flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                          <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          {m.rating}
                        </div>
                      </div>
                    ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Notifications</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {isLoading
                  ? Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-10 rounded-lg" />)
                  : data?.notifications.map((note, index) => (
                      <div key={index} className="flex items-center gap-3 rounded-lg border p-3 text-xs text-foreground">
                        <Bell className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <span>{note}</span>
                      </div>
                    ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2">
                {[
                  { label: "Book Mechanic", href: "/booking" },
                  { label: "Contact Support", href: "/tracking" },
                  { label: "Submit Feedback", href: "/tracking" },
                ].map((action) => (
                  <Button key={action.label} asChild variant="outline" className="justify-start">
                    <Link href={action.href}>
                      <Star className="h-4 w-4" aria-hidden="true" />
                      {action.label}
                    </Link>
                  </Button>
                ))}
              </CardContent>
            </Card>
          </aside>
        </div>
      </DashboardShell>

      <VehicleModal
        isOpen={isModalOpen}
        initialData={editingVehicle}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          refetchVehicles();
          triggerNotification(editingVehicle ? "Vehicle updated successfully!" : "New vehicle added successfully!");
        }}
      />

      <DeleteVehicleModal
        isOpen={Boolean(deletingVehicle)}
        vehicle={deletingVehicle}
        onClose={() => setDeletingVehicle(null)}
        onSuccess={() => {
          refetchVehicles();
          triggerNotification("Vehicle removed successfully!");
        }}
      />
    </ProtectedRoute>
  );
}
