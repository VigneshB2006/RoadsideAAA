"use client";

import * as React from "react";
import axios from "axios";
import { AlertCircle, Car, Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import type { FuelType, Vehicle, VehicleType } from "@/types";

type VehicleModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData?: Vehicle | null;
};

export function VehicleModal({ isOpen, onClose, onSuccess, initialData }: VehicleModalProps) {
  const isEditing = Boolean(initialData?._id);

  const [name, setName] = React.useState("");
  const [registrationNumber, setRegistrationNumber] = React.useState("");
  const [type, setType] = React.useState<VehicleType>("car");
  const [make, setMake] = React.useState("");
  const [modelName, setModelName] = React.useState("");
  const [year, setYear] = React.useState<number>(new Date().getFullYear());
  const [fuelType, setFuelType] = React.useState<FuelType>("petrol");

  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (initialData) {
      setName(initialData.name || "");
      setRegistrationNumber(initialData.registrationNumber || initialData.plate || "");
      setType(initialData.type || "car");
      setMake(initialData.make || "");
      setModelName(initialData.model || "");
      setYear(initialData.year || new Date().getFullYear());
      setFuelType(initialData.fuelType || "petrol");
    } else {
      setName("");
      setRegistrationNumber("");
      setType("car");
      setMake("");
      setModelName("");
      setYear(new Date().getFullYear());
      setFuelType("petrol");
    }
    setError(null);
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim() || name.trim().length < 2) {
      setError("Vehicle name must be at least 2 characters.");
      return;
    }
    if (!registrationNumber.trim() || registrationNumber.trim().length < 4) {
      setError("Registration number must be at least 4 characters.");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        name: name.trim(),
        registrationNumber: registrationNumber.trim().toUpperCase(),
        type,
        make: make.trim() || undefined,
        model: modelName.trim() || undefined,
        year: Number(year) || undefined,
        fuelType,
      };

      if (isEditing && initialData?._id) {
        const { data } = await api.put(`/vehicles/${initialData._id}`, payload);
        if (!data.success) throw new Error("Failed to update vehicle");
      } else {
        const { data } = await api.post("/vehicles", payload);
        if (!data.success) throw new Error("Failed to add vehicle");
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      console.error("Vehicle submit error:", err);
      if (axios.isAxiosError(err)) {
        const msg = (err.response?.data as { message?: string })?.message;
        if (err.response?.status === 409 || msg?.includes("duplicate") || msg?.includes("E11000")) {
          setError("A vehicle with this registration number already exists.");
        } else if (msg) {
          setError(msg);
        } else {
          setError("Failed to save vehicle details. Please try again.");
        }
      } else {
        setError("An unexpected error occurred. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg rounded-xl border bg-card p-6 shadow-2xl animate-in fade-in zoom-in-95">
        <div className="flex items-center justify-between border-b pb-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
              <Car className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-foreground">{isEditing ? "Edit Vehicle" : "Add New Vehicle"}</h2>
              <p className="text-xs text-muted-foreground">Save your vehicle for 1-tap emergency assistance</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {error ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-medium">
              Vehicle Display Name *
              <Input
                placeholder="e.g. Hyundai Creta SX"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>

            <label className="grid gap-1.5 text-xs font-medium">
              Registration Number *
              <Input
                placeholder="e.g. KA05AA4321"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value.toUpperCase())}
                required
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="grid gap-1.5 text-xs font-medium">
              Vehicle Type
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={type}
                onChange={(e) => setType(e.target.value as VehicleType)}
              >
                <option value="car">Car</option>
                <option value="suv">SUV</option>
                <option value="bike">Bike / Scooter</option>
                <option value="truck">Truck</option>
                <option value="van">Van</option>
              </select>
            </label>

            <label className="grid gap-1.5 text-xs font-medium">
              Brand / Make
              <Input
                placeholder="e.g. Hyundai"
                value={make}
                onChange={(e) => setMake(e.target.value)}
              />
            </label>

            <label className="grid gap-1.5 text-xs font-medium">
              Model
              <Input
                placeholder="e.g. Creta"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-medium">
              Manufacture Year
              <Input
                type="number"
                min={1980}
                max={2100}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
              />
            </label>

            <label className="grid gap-1.5 text-xs font-medium">
              Fuel Type
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={fuelType}
                onChange={(e) => setFuelType(e.target.value as FuelType)}
              >
                <option value="petrol">Petrol</option>
                <option value="diesel">Diesel</option>
                <option value="ev">Electric (EV)</option>
                <option value="hybrid">Hybrid</option>
                <option value="cng">CNG</option>
              </select>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="mr-2 h-4 w-4" />
                  {isEditing ? "Update Vehicle" : "Add Vehicle"}
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
