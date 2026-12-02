"use client";

import * as React from "react";
import axios from "axios";
import { AlertCircle, CheckCircle2, Loader2, MapPin, Navigation } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";

const problemCategories = [
  "Vehicle breakdown",
  "Engine problem",
  "Battery problem",
  "Tyre puncture",
  "Fuel problem",
  "Starting problem",
  "Accident assistance",
  "Other",
];

const bookingPhoneValidationMessage =
  "Enter 7 to 15 digits. A leading + is optional; spaces, hyphens, and parentheses are allowed.";

function normalizeBookingPhone(phone: string) {
  const formattedPhone = phone.trim();
  if (
    formattedPhone.length === 0 ||
    formattedPhone.length > 30 ||
    !/^\+?[0-9 \t()-]+$/.test(formattedPhone)
  ) {
    return null;
  }

  let insideParentheses = false;
  for (const character of formattedPhone) {
    if (character === "(") {
      if (insideParentheses) return null;
      insideParentheses = true;
    } else if (character === ")") {
      if (!insideParentheses) return null;
      insideParentheses = false;
    }
  }
  if (insideParentheses) return null;

  const normalizedPhone = formattedPhone.replace(/[ \t()-]/g, "");
  return /^\+?\d{7,15}$/.test(normalizedPhone) ? normalizedPhone : null;
}

type CreatedBooking = {
  id: string;
  code: string;
  status: string;
  createdAt: string;
};

export default function BookingPage() {
  const router = useRouter();
  const [vehicleType, setVehicleType] = React.useState("car");
  const [vehicleName, setVehicleName] = React.useState("");
  const [registrationNumber, setRegistrationNumber] = React.useState("");
  const [problemCategory, setProblemCategory] = React.useState(problemCategories[0]);
  const [faultDescription, setFaultDescription] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [locationAddress, setLocationAddress] = React.useState("");
  const [latitude, setLatitude] = React.useState("");
  const [longitude, setLongitude] = React.useState("");
  const [locationMessage, setLocationMessage] = React.useState("");
  const [isGettingLocation, setIsGettingLocation] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = React.useState<CreatedBooking | null>(null);
  const customerPhoneInput = React.useRef<HTMLInputElement>(null);

  const requestLocation = () => {
    setLocationMessage("");
    if (!navigator.geolocation) {
      setLocationMessage("GPS is unavailable in this browser. Enter the address and coordinates manually if known.");
      return;
    }

    setIsGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLatitude(String(coords.latitude));
        setLongitude(String(coords.longitude));
        setLocationAddress((current) => current || `GPS location (${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)})`);
        setLocationMessage("Current GPS coordinates captured.");
        setIsGettingLocation(false);
      },
      () => {
        setLocationMessage("Location permission was unavailable. Enter your location manually; coordinates are optional.");
        setIsGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);

    const normalizedCustomerPhone = normalizeBookingPhone(customerPhone);
    if (!normalizedCustomerPhone) {
      const input = customerPhoneInput.current;
      if (input) {
        input.setCustomValidity(
          customerPhone.trim() ? bookingPhoneValidationMessage : "Enter a contact phone number.",
        );
        input.reportValidity();
      }
      setIsSubmitting(false);
      return;
    }

    const lat = latitude.trim() ? Number(latitude) : null;
    const lng = longitude.trim() ? Number(longitude) : null;
    if ((lat === null) !== (lng === null) || (lat !== null && (!Number.isFinite(lat) || Math.abs(lat) > 90)) ||
        (lng !== null && (!Number.isFinite(lng) || Math.abs(lng) > 180))) {
      setSubmitError("Enter both valid latitude and longitude values, or leave both blank.");
      setIsSubmitting(false);
      return;
    }

    try {
      const { data } = await api.post("/booking", {
        vehicleType,
        vehicleName: vehicleName.trim(),
        registrationNumber: registrationNumber.trim(),
        problemCategory,
        serviceType: problemCategory,
        faultDescription: faultDescription.trim(),
        customerPhone: normalizedCustomerPhone,
        customerLocation: {
          address: locationAddress.trim(),
          ...(lat !== null && lng !== null ? { coordinates: [lng, lat] } : {}),
        },
      });

      if (!data.success || !data.booking?._id) {
        throw new Error(data.message || "The server did not confirm the booking.");
      }

      setCreatedBooking({
        id: data.booking._id,
        code: data.booking.code,
        status: data.booking.status,
        createdAt: data.booking.createdAt || new Date().toISOString(),
      });
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setSubmitError((error.response?.data as { message?: string } | undefined)?.message || "Unable to submit your booking.");
      } else {
        setSubmitError(error instanceof Error ? error.message : "Unable to submit your booking.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (createdBooking) {
    return (
      <ProtectedRoute allowedRoles={["customer"]}>
        <main className="mx-auto min-h-screen max-w-3xl px-4 py-10 sm:px-6">
          <Card className="border-blue-200 shadow-lg">
            <CardHeader className="items-center text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-blue-50 text-primary">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </span>
              <Badge variant="blue">{createdBooking.status}</Badge>
              <CardTitle className="text-2xl">Booking submitted</CardTitle>
              <CardDescription>
                We are notifying available mechanics. Your booking time and current status are below.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 rounded-xl border bg-blue-50/50 p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">Booking ID</p>
                  <p className="mt-1 font-semibold">{createdBooking.code}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Current status</p>
                  <p className="mt-1 font-semibold">{createdBooking.status}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Booking time</p>
                  <time className="mt-1 block font-medium" dateTime={createdBooking.createdAt}>
                    {new Date(createdBooking.createdAt).toLocaleString()}
                  </time>
                </div>
              </div>
              <div className="flex flex-col justify-center gap-3 sm:flex-row">
                <Button onClick={() => router.push(`/tracking?id=${createdBooking.id}`)}>View booking status</Button>
                <Button variant="outline" asChild><Link href="/dashboard/customer">Customer dashboard</Link></Button>
              </div>
            </CardContent>
          </Card>
        </main>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute allowedRoles={["customer"]}>
      <main className="mx-auto min-h-screen max-w-3xl px-4 py-8 sm:px-6">
        <Card className="shadow-sm">
          <CardHeader>
            <Badge variant="blue" className="w-fit">Roadside assistance</Badge>
            <CardTitle className="text-2xl">Book Assistance</CardTitle>
            <CardDescription>Tell us what happened and where you are. You can submit an address without GPS coordinates.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={handleSubmit}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm font-medium">
                  Vehicle type
                  <select required value={vehicleType} onChange={(event) => setVehicleType(event.target.value)} className="h-11 w-full rounded-lg border bg-white px-3 text-foreground">
                    {["car", "bike", "truck", "suv", "van"].map((item) => <option key={item} value={item}>{item.toUpperCase()}</option>)}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Vehicle name / model
                  <input required minLength={2} maxLength={100} value={vehicleName} onChange={(event) => setVehicleName(event.target.value)} placeholder="e.g. Honda City" className="h-11 w-full rounded-lg border bg-white px-3 font-normal" />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Registration number
                  <input required minLength={2} maxLength={30} value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} placeholder="e.g. KA 01 AB 1234" className="h-11 w-full rounded-lg border bg-white px-3 font-normal" />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Problem category
                  <select required value={problemCategory} onChange={(event) => setProblemCategory(event.target.value)} className="h-11 w-full rounded-lg border bg-white px-3 text-foreground">
                    {problemCategories.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
                  Description of the vehicle fault
                  <textarea required minLength={3} maxLength={1000} rows={3} value={faultDescription} onChange={(event) => setFaultDescription(event.target.value)} placeholder="Describe the issue and any details that may help the mechanic." className="w-full rounded-lg border bg-white px-3 py-2 font-normal" />
                </label>
                <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
                  Customer phone number
                  <input
                    required
                    type="tel"
                    maxLength={30}
                    title={bookingPhoneValidationMessage}
                    aria-describedby="booking-phone-help"
                    ref={customerPhoneInput}
                    value={customerPhone}
                    onInvalid={(event) => event.currentTarget.setCustomValidity(
                      event.currentTarget.value.trim()
                        ? bookingPhoneValidationMessage
                        : "Enter a contact phone number.",
                    )}
                    onChange={(event) => {
                      event.currentTarget.setCustomValidity("");
                      setCustomerPhone(event.target.value);
                    }}
                    placeholder="+44 20 7946 0958"
                    className="h-11 w-full rounded-lg border bg-white px-3 font-normal"
                  />
                  <p id="booking-phone-help" className="text-xs font-normal text-muted-foreground">
                    {bookingPhoneValidationMessage} Example: +44 20 7946 0958 or 1-415-555-2671.
                  </p>
                </label>
              </div>

              <section className="space-y-3 rounded-xl border bg-blue-50/40 p-4" aria-labelledby="location-heading">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 id="location-heading" className="flex items-center gap-2 font-semibold"><MapPin className="h-4 w-4 text-primary" />Current location</h2>
                    <p className="mt-1 text-xs text-muted-foreground">Share GPS or enter the location manually.</p>
                  </div>
                  <Button type="button" variant="outline" onClick={requestLocation} disabled={isGettingLocation}>
                    {isGettingLocation ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Navigation className="mr-2 h-4 w-4" />}
                    Use my location
                  </Button>
                </div>
                <label className="block space-y-1.5 text-sm font-medium">
                  Address or location description
                  <input required minLength={2} maxLength={300} value={locationAddress} onChange={(event) => setLocationAddress(event.target.value)} placeholder="Street, landmark, area, city" className="h-11 w-full rounded-lg border bg-white px-3 font-normal" />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1.5 text-sm font-medium">
                    Latitude <span className="font-normal text-muted-foreground">(optional)</span>
                    <input type="number" step="any" min="-90" max="90" value={latitude} onChange={(event) => setLatitude(event.target.value)} placeholder="e.g. 12.9716" className="h-11 w-full rounded-lg border bg-white px-3 font-normal" />
                  </label>
                  <label className="space-y-1.5 text-sm font-medium">
                    Longitude <span className="font-normal text-muted-foreground">(optional)</span>
                    <input type="number" step="any" min="-180" max="180" value={longitude} onChange={(event) => setLongitude(event.target.value)} placeholder="e.g. 77.5946" className="h-11 w-full rounded-lg border bg-white px-3 font-normal" />
                  </label>
                </div>
                {locationMessage ? <p className="text-sm text-muted-foreground" role="status">{locationMessage}</p> : null}
                <p className="text-xs text-muted-foreground">Distance and approximate assistance amount are unavailable unless both your and a mechanic&apos;s coordinates are available.</p>
              </section>

              {submitError ? (
                <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{submitError}
                </p>
              ) : null}
              <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {isSubmitting ? "Submitting booking…" : "Submit Booking"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </ProtectedRoute>
  );
}
