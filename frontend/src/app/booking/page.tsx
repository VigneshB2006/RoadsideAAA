"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import {
  AlertCircle,
  ArrowRight,
  Car,
  CheckCircle2,
  LocateFixed,
  Loader2,
  MapPin,
  MapPinned,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  Wrench,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { MockMap } from "@/components/dashboards/mock-map";
import { VehicleModal } from "@/components/dashboards/vehicle-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { emergencyServices } from "@/lib/data";
import { formatCurrency } from "@/lib/utils";
import type { Vehicle } from "@/types";

type BackendService = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  basePrice: number;
  averageEtaMinutes: number;
};

type BackendMechanic = {
  _id: string;
  businessName: string;
  serviceCategories: string[];
  verificationStatus: string;
  availability: boolean;
  ratingAverage: number;
  ratingCount: number;
  completedJobs: number;
  currentLocation?: {
    coordinates: [number, number];
    address?: string;
  };
  user?: {
    _id: string;
    name: string;
    email?: string | null;
    phone: string;
  };
};

type BookingSuccessState = {
  id: string;
  code: string;
  serviceType: string;
  status: string;
  vehicleName: string;
  mechanicName: string;
  locationAddress: string;
  totalPrice: number;
  etaMinutes: number;
};

export default function BookingPage() {
  const router = useRouter();

  // Selected State
  const [selectedServiceIndex, setSelectedServiceIndex] = React.useState(0);
  const [selectedVehicleId, setSelectedVehicleId] = React.useState<string | null>(null);
  const [selectedMechanicId, setSelectedMechanicId] = React.useState<string | null>(null);

  // Location State
  const [coordinates, setCoordinates] = React.useState<[number, number]>([77.6412, 12.9719]); // [lng, lat]
  const [locationAddress, setLocationAddress] = React.useState("Indiranagar, Bengaluru");
  const [locationStatus, setLocationStatus] = React.useState<"idle" | "getting" | "success" | "denied">("idle");
  const [locationError, setLocationError] = React.useState<string | null>(null);

  // UI Modals & Submitting
  const [isAddVehicleOpen, setIsAddVehicleOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  // Confirmed Booking State
  const [confirmedBooking, setConfirmedBooking] = React.useState<BookingSuccessState | null>(null);

  // Fetch Services from backend
  const { data: servicesData } = useQuery({
    queryKey: ["services"],
    queryFn: async () => {
      try {
        const { data } = await api.get("/services");
        if (data.success && data.services?.length) {
          return data.services as BackendService[];
        }
      } catch (err) {
        console.warn("Could not fetch services from API, fallback to default", err);
      }
      return null;
    },
  });

  const servicesList = servicesData || emergencyServices.map((s, idx) => ({
    _id: `srv-${idx}`,
    name: s.name,
    slug: s.name.toLowerCase().replace(/\s+/g, "-"),
    description: s.description,
    basePrice: s.basePrice,
    averageEtaMinutes: parseInt(s.eta) || 18,
  }));

  const activeService = servicesList[selectedServiceIndex] || servicesList[0];

  // Fetch Customer Vehicles
  const {
    data: vehicles = [],
    isLoading: isLoadingVehicles,
    refetch: refetchVehicles,
  } = useQuery({
    queryKey: ["vehicles"],
    queryFn: async () => {
      try {
        const { data } = await api.get("/vehicles");
        return (data.vehicles || []) as Vehicle[];
      } catch {
        return [];
      }
    },
  });

  // Auto-select first vehicle when loaded
  React.useEffect(() => {
    if (vehicles.length > 0 && !selectedVehicleId) {
      setSelectedVehicleId(vehicles[0]._id || null);
    }
  }, [vehicles, selectedVehicleId]);

  const selectedVehicle = vehicles.find((v) => v._id === selectedVehicleId) || vehicles[0];

  // Fetch Mechanics from backend (SECTION 5)
  const {
    data: mechanicsList = [],
    isLoading: isLoadingMechanics,
    isRefetching: isRefetchingMechanics,
    refetch: refetchMechanics,
    error: mechanicsError,
  } = useQuery({
    queryKey: ["mechanics", coordinates[0], coordinates[1], activeService?.name],
    queryFn: async () => {
      try {
        const { data } = await api.get("/mechanics", {
          params: {
            lng: coordinates[0],
            lat: coordinates[1],
            service: activeService?.name,
          },
        });
        if (data.success && Array.isArray(data.mechanics)) {
          return data.mechanics as BackendMechanic[];
        }
      } catch (err) {
        console.warn("Mechanics fetch error", err);
      }
      return [];
    },
  });

  // Auto-select first mechanic when mechanics list changes
  React.useEffect(() => {
    if (mechanicsList.length > 0) {
      if (!selectedMechanicId || !mechanicsList.some((m) => m._id === selectedMechanicId)) {
        setSelectedMechanicId(mechanicsList[0]._id);
      }
    } else {
      setSelectedMechanicId(null);
    }
  }, [mechanicsList, selectedMechanicId]);

  const selectedMechanic = mechanicsList.find((m) => m._id === selectedMechanicId) || mechanicsList[0];

  // Geolocation Handler
  const requestLocation = () => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser.");
      setLocationStatus("denied");
      return;
    }

    setLocationStatus("getting");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lng = pos.coords.longitude;
        const lat = pos.coords.latitude;
        setCoordinates([lng, lat]);
        setLocationAddress(`GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        setLocationStatus("success");
      },
      (err) => {
        console.warn("Geolocation denied or failed:", err.message);
        setLocationStatus("denied");
        setLocationError("Location access is required to find nearby mechanics.");
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  };

  // Pricing Calculation
  const basePrice = activeService ? activeService.basePrice : 799;
  const distanceFee = 120;
  const totalEstimate = basePrice + distanceFee;

  // Confirm Booking Submission (SECTION 6)
  const handleConfirmBooking = async () => {
    setSubmitError(null);

    if (vehicles.length === 0 || !selectedVehicle) {
      setSubmitError("Please add or select a vehicle before requesting assistance.");
      return;
    }

    if (!activeService) {
      setSubmitError("Please select a service type.");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        vehicleId: selectedVehicle._id,
        mechanicId: selectedMechanic?._id,
        serviceType: activeService.name,
        serviceId: activeService._id.startsWith("srv-") ? undefined : activeService._id,
        customerLocation: {
          address: locationAddress,
          coordinates: [coordinates[0], coordinates[1]],
        },
        notes: `Emergency request for ${selectedVehicle.name}`,
      };

      const { data } = await api.post("/booking", payload);

      if (!data.success || !data.booking) {
        throw new Error(data.message || "Failed to create booking");
      }

      const booking = data.booking;
      setConfirmedBooking({
        id: booking._id,
        code: booking.code || "RAA-24091",
        serviceType: booking.serviceType,
        status: booking.status || "Requested",
        vehicleName: selectedVehicle.name,
        mechanicName: selectedMechanic?.user?.name || selectedMechanic?.businessName || "Assigned Partner",
        locationAddress: locationAddress,
        totalPrice: booking.estimate?.total || totalEstimate,
        etaMinutes: booking.etaMinutes || activeService.averageEtaMinutes || 15,
      });
    } catch (err: unknown) {
      console.error("Booking error:", err);
      if (axios.isAxiosError(err)) {
        const msg = (err.response?.data as { message?: string })?.message;
        setSubmitError(msg || "Unable to create your request. Please try again.");
      } else {
        setSubmitError("Something went wrong creating your booking. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // SUCCESS SCREEN IF BOOKING IS CONFIRMED
  if (confirmedBooking) {
    return (
      <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl space-y-6">
          <Card className="border-green-200 bg-card shadow-2xl dark:border-green-400/30">
            <CardHeader className="text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-green-100 text-success dark:bg-green-400/20">
                <CheckCircle2 className="h-10 w-10" />
              </span>
              <Badge variant="green" className="mx-auto mt-4 w-fit text-xs uppercase tracking-wider">
                {confirmedBooking.status}
              </Badge>
              <CardTitle className="mt-2 text-3xl font-bold text-foreground">Assistance Request Confirmed</CardTitle>
              <CardDescription className="text-base">
                Your request ID is <strong className="text-primary font-mono">{confirmedBooking.code}</strong>. A verified mechanic is on the way.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 border-t pt-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border p-4">
                  <p className="text-xs text-muted-foreground">Requested Service</p>
                  <p className="mt-1 font-semibold text-foreground">{confirmedBooking.serviceType}</p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-xs text-muted-foreground">Assigned Vehicle</p>
                  <p className="mt-1 font-semibold text-foreground">{confirmedBooking.vehicleName}</p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-xs text-muted-foreground">Mechanic Partner</p>
                  <p className="mt-1 font-semibold text-foreground">{confirmedBooking.mechanicName}</p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-xs text-muted-foreground">Estimated Arrival</p>
                  <p className="mt-1 font-semibold text-foreground">{confirmedBooking.etaMinutes} mins</p>
                </div>
              </div>

              <div className="rounded-lg border bg-muted/30 p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Breakdown Location</p>
                  <p className="text-sm font-medium text-foreground">{confirmedBooking.locationAddress}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Estimated Cost</p>
                  <p className="text-lg font-bold text-foreground">{formatCurrency(confirmedBooking.totalPrice)}</p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-center pt-2">
                <Button size="lg" className="w-full sm:w-auto" onClick={() => router.push("/tracking")}>
                  Track Assistance Live <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                <Button size="lg" variant="outline" className="w-full sm:w-auto" onClick={() => setConfirmedBooking(null)}>
                  Book Another Request
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      {/* Header Banner */}
      <section className="border-b bg-card/55 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Badge variant="red">
              <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              SOS Booking
            </Badge>
            <h1 className="mt-4 text-4xl font-semibold tracking-normal text-foreground">Request roadside assistance</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Select a service, choose your vehicle, share location, pick a verified mechanic, and confirm your request.
            </p>
          </div>
          <Button size="lg" variant="danger" onClick={requestLocation}>
            <LocateFixed className="mr-2 h-4 w-4" aria-hidden="true" />
            SOS Auto Detect Location
          </Button>
        </div>
      </section>

      {/* Main Booking Content */}
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
        <div className="space-y-6">
          {/* STEP 1: Select Service */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs text-white font-bold">1</span>
                Choose Service
              </CardTitle>
              <CardDescription>Select the category matching your roadside issue.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {servicesList.map((item, index) => {
                const isSelected = selectedServiceIndex === index;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => setSelectedServiceIndex(index)}
                    className={`rounded-lg border p-4 text-left transition hover:-translate-y-0.5 ${
                      isSelected ? "border-primary bg-blue-50 dark:bg-blue-400/10 shadow-sm" : "bg-background"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className={`grid h-10 w-10 place-items-center rounded-lg ${isSelected ? "bg-primary text-white" : "bg-muted text-muted-foreground"}`}>
                        <Wrench className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <Badge variant="blue">{item.averageEtaMinutes} min</Badge>
                    </div>
                    <p className="mt-4 text-sm font-semibold text-foreground">{item.name}</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground line-clamp-2">{item.description}</p>
                    <p className="mt-3 text-xs font-bold text-primary">From {formatCurrency(item.basePrice)}</p>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* STEP 2: Select Vehicle */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs text-white font-bold">2</span>
                  Select Vehicle
                </CardTitle>
                <CardDescription>Choose the vehicle experiencing the breakdown.</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => setIsAddVehicleOpen(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Add Vehicle
              </Button>
            </CardHeader>
            <CardContent>
              {isLoadingVehicles ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Skeleton className="h-20 rounded-lg" />
                  <Skeleton className="h-20 rounded-lg" />
                </div>
              ) : vehicles.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center">
                  <Car className="mx-auto h-8 w-8 text-muted-foreground" />
                  <p className="mt-2 text-sm font-medium text-foreground">Please add a vehicle before requesting assistance.</p>
                  <Button size="sm" className="mt-3" onClick={() => setIsAddVehicleOpen(true)}>
                    <Plus className="mr-1 h-4 w-4" /> Add Vehicle
                  </Button>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {vehicles.map((v) => {
                    const isSelected = v._id === selectedVehicleId;
                    const regNo = v.registrationNumber || v.plate || "N/A";
                    return (
                      <button
                        key={v._id || regNo}
                        type="button"
                        onClick={() => setSelectedVehicleId(v._id || null)}
                        className={`rounded-lg border p-4 text-left transition ${
                          isSelected ? "border-primary bg-blue-50 dark:bg-blue-400/10 ring-1 ring-primary" : "bg-background"
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <p className="font-semibold text-foreground">{v.name}</p>
                          <Badge variant={isSelected ? "blue" : "neutral"}>{regNo}</Badge>
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {[v.make, v.model, v.fuelType?.toUpperCase()].filter(Boolean).join(" • ")}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* STEP 3: Share Current Location */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs text-white font-bold">3</span>
                  Current Location
                </CardTitle>
                <CardDescription>Location drives ETA, pricing, and nearby partner ranking.</CardDescription>
              </div>
              <Button type="button" variant={locationStatus === "success" ? "secondary" : "primary"} onClick={requestLocation} disabled={locationStatus === "getting"}>
                {locationStatus === "getting" ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <MapPinned className="mr-2 h-4 w-4" aria-hidden="true" />
                )}
                {locationStatus === "success" ? "Location Shared" : "Share GPS Location"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {locationError ? (
                <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{locationError}</span>
                </div>
              ) : null}

              <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3 text-xs font-medium text-foreground">
                <MapPin className="h-4 w-4 text-primary shrink-0" />
                <span className="flex-1 truncate">{locationAddress}</span>
              </div>

              <MockMap title="Nearby Mechanics Map" eta={`${activeService?.averageEtaMinutes || 14} min`} compact />
            </CardContent>
          </Card>
        </div>

        {/* Aside: SECTION 5 Mechanics List & SECTION 6 Booking Review */}
        <aside className="space-y-6">
          {/* SECTION 5: Nearby Mechanics Selection */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs text-white font-bold">4</span>
                  Nearby Mechanics
                </CardTitle>
                <CardDescription>Verified partners available for {activeService?.name}.</CardDescription>
              </div>
              <Button size="icon" variant="ghost" title="Retry Search" onClick={() => refetchMechanics()} disabled={isRefetchingMechanics}>
                <RefreshCw className={`h-4 w-4 ${isRefetchingMechanics ? "animate-spin" : ""}`} />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {isLoadingMechanics ? (
                Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-24 rounded-lg" />)
              ) : mechanicsError ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200">
                  Unable to load mechanics. Click Retry Search above.
                </div>
              ) : mechanicsList.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center">
                  <UserCheck className="mx-auto h-8 w-8 text-muted-foreground" />
                  <p className="mt-2 text-sm font-semibold text-foreground">No nearby mechanics are currently available.</p>
                  <p className="mt-1 text-xs text-muted-foreground">Try selecting a different service category or retry search.</p>
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => refetchMechanics()}>
                    <RefreshCw className="mr-1 h-3.5 w-3.5" /> Retry Search
                  </Button>
                </div>
              ) : (
                mechanicsList.map((m) => {
                  const isSelected = m._id === selectedMechanicId;
                  const name = m.user?.name || m.businessName;
                  const rating = m.ratingAverage || 4.8;
                  const jobs = m.completedJobs || 0;

                  return (
                    <button
                      key={m._id}
                      type="button"
                      onClick={() => setSelectedMechanicId(m._id)}
                      className={`w-full rounded-lg border p-4 text-left transition hover:-translate-y-0.5 ${
                        isSelected ? "border-success bg-green-50 dark:bg-green-400/10 ring-1 ring-success" : "bg-background"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-foreground">{name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{m.businessName}</p>
                        </div>
                        <ShieldCheck className="h-5 w-5 text-success shrink-0" aria-hidden="true" />
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Badge variant="green" className="flex items-center gap-1">
                          <Star className="h-3 w-3 fill-current" /> {rating} ({jobs})
                        </Badge>
                        <Badge variant="blue">Available Now</Badge>
                        <Badge variant="neutral">Indiranagar</Badge>
                      </div>
                      <div className="mt-3 text-xs font-semibold text-success">
                        {isSelected ? "✓ Selected Mechanic" : "Click to select"}
                      </div>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* STEP 5 & 6: Price Estimate & Confirm Booking */}
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs text-white font-bold">5</span>
                Review & Confirm Request
              </CardTitle>
              <CardDescription>Review breakdown estimate before confirming.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {submitError ? (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              ) : null}

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Selected Service:</span>
                  <strong className="text-foreground">{activeService?.name}</strong>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Selected Vehicle:</span>
                  <strong className="text-foreground">{selectedVehicle ? selectedVehicle.name : "None selected"}</strong>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Selected Mechanic:</span>
                  <strong className="text-foreground">
                    {selectedMechanic ? selectedMechanic.user?.name || selectedMechanic.businessName : "Auto Assign"}
                  </strong>
                </div>
              </div>

              <div className="border-t pt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Base Service Fee</span>
                  <span className="font-semibold text-foreground">{formatCurrency(basePrice)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Distance & Dispatch Fee</span>
                  <span className="font-semibold text-foreground">{formatCurrency(distanceFee)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 text-sm">
                  <span className="font-bold text-foreground">Total Estimate</span>
                  <span className="text-xl font-extrabold text-foreground">{formatCurrency(totalEstimate)}</span>
                </div>
              </div>

              <Button
                className="w-full"
                size="lg"
                onClick={handleConfirmBooking}
                disabled={isSubmitting || vehicles.length === 0}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Creating Request...
                  </>
                ) : (
                  <>
                    Confirm Assistance <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </aside>
      </section>

      {/* Add Vehicle Modal */}
      <VehicleModal
        isOpen={isAddVehicleOpen}
        onClose={() => setIsAddVehicleOpen(false)}
        onSuccess={() => {
          refetchVehicles();
        }}
      />
    </main>
  );
}
