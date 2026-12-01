import { AlertOctagon, CheckCircle2, Circle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ServiceStatus } from "@/types";

const trackingFlowSteps = [
  "Waiting for mechanic",
  "Mechanic accepted",
  "Mechanic travelling",
  "Mechanic arrived",
  "Work in progress",
  "Work completed",
  "Booking completed",
] as const;

function normalizeStatus(status: ServiceStatus): string {
  if (status === "Requested") return "Waiting for mechanic";
  if (status === "Accepted") return "Mechanic accepted";
  if (status === "Mechanic On The Way") return "Mechanic travelling";
  if (status === "Arrived") return "Mechanic arrived";
  if (status === "Repair Started") return "Work in progress";
  if (status === "Repair Completed") return "Work completed";
  if (status === "Completed" || status === "Payment Pending") return "Booking completed";
  return status;
}

export function StatusTimeline({ current }: { current: ServiceStatus }) {
  if (current === "Cancelled") {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-center dark:border-red-400/30 dark:bg-red-400/10">
        <AlertOctagon className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
        <h4 className="mt-2 text-sm font-bold text-red-900 dark:text-red-200">Service Request Cancelled</h4>
        <p className="mt-1 text-xs text-red-700 dark:text-red-300">
          This roadside assistance booking has been cancelled. You can create a new request anytime.
        </p>
      </div>
    );
  }

  const normalizedCurrent = normalizeStatus(current);
  const currentIndex = (trackingFlowSteps as readonly string[]).indexOf(normalizedCurrent);
  const effectiveIndex = currentIndex >= 0 ? currentIndex : 0;

  return (
    <div className="space-y-4">
      {trackingFlowSteps.map((status, index) => {
        const done = index <= effectiveIndex;
        const active = index === effectiveIndex;

        return (
          <div key={status} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className={done ? "text-success" : "text-muted-foreground"}>
                {done ? <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> : <Circle className="h-5 w-5" aria-hidden="true" />}
              </span>
              {index < trackingFlowSteps.length - 1 ? <span className="mt-2 h-7 w-px bg-border" /> : null}
            </div>
            <div className="flex-1 pb-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className={`text-sm font-semibold ${active ? "text-primary font-bold" : "text-foreground"}`}>{status}</p>
                {active ? <Badge variant="blue">Current Stage</Badge> : null}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {done
                  ? active
                    ? "In progress — partner updating in real time."
                    : "Completed step."
                  : "Pending next partner update."}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
