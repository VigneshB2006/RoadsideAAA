"use client";

import * as React from "react";
import axios from "axios";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Vehicle } from "@/types";

type DeleteVehicleModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  vehicle: Vehicle | null;
};

export function DeleteVehicleModal({ isOpen, onClose, onSuccess, vehicle }: DeleteVehicleModalProps) {
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (!isOpen || !vehicle) return null;

  const vehicleId = vehicle._id;
  const displayName = vehicle.name;
  const regNo = vehicle.registrationNumber || vehicle.plate;

  async function handleDelete() {
    if (!vehicleId) return;
    setError(null);
    setIsDeleting(true);

    try {
      const { data } = await api.delete(`/vehicles/${vehicleId}`);
      if (!data.success) throw new Error("Failed to delete vehicle");

      onSuccess();
      onClose();
    } catch (err: unknown) {
      console.error("Delete vehicle error:", err);
      if (axios.isAxiosError(err)) {
        const msg = (err.response?.data as { message?: string })?.message;
        setError(msg || "Could not delete vehicle. Please try again.");
      } else {
        setError("An unexpected error occurred. Please try again.");
      }
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-xl border bg-card p-6 shadow-2xl animate-in fade-in zoom-in-95">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2 text-danger">
            <AlertTriangle className="h-5 w-5" />
            <h3 className="font-semibold text-foreground">Remove Vehicle</h3>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {error ? (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200">
            {error}
          </div>
        ) : null}

        <div className="mt-4 text-sm text-muted-foreground">
          Are you sure you want to remove <strong className="text-foreground">{displayName}</strong> ({regNo}) from your account? This action cannot be undone.
        </div>

        <div className="mt-6 flex items-center justify-end gap-2 border-t pt-4">
          <Button variant="outline" onClick={onClose} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDelete} disabled={isDeleting}>
            {isDeleting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Removing...
              </>
            ) : (
              <>
                <Trash2 className="mr-2 h-4 w-4" />
                Confirm Delete
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
