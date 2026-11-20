import { Clock, MapPin, Navigation, ShieldCheck, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type MockMapProps = {
  title?: string;
  eta?: string;
  compact?: boolean;
  customerLocation?: {
    address?: string;
    coordinates?: [number, number];
  };
  mechanicLocation?: {
    address?: string;
    coordinates?: [number, number];
  };
  mechanicName?: string;
  status?: string;
};

// Calculate approximate distance between coordinates (in km)
function calculateDistance(
  c1?: [number, number],
  c2?: [number, number]
): string {
  if (!c1 || !c2 || !c1.length || !c2.length) return "1.8 km";
  const [lng1, lat1] = c1;
  const [lng2, lat2] = c2;
  const R = 6371; // Earth radius km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const dist = R * c;
  return `${dist.toFixed(1)} km`;
}

export function MockMap({
  title = "Live Assistance Map",
  eta = "8 min",
  compact = false,
  customerLocation,
  mechanicLocation,
  mechanicName = "Assigned Mechanic",
  status = "Accepted",
}: MockMapProps) {
  const customerCoords = customerLocation?.coordinates || [77.6387, 12.9719];
  const mechanicCoords = mechanicLocation?.coordinates || [77.6200, 12.9650];
  const distanceStr = calculateDistance(customerCoords, mechanicCoords);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{title}</CardTitle>
        <Badge variant="green">
          <Clock className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
          {eta}
        </Badge>
      </CardHeader>
      <CardContent className="pt-0">
        <div
          className={`relative overflow-hidden rounded-lg border map-grid ${
            compact ? "h-72" : "h-[26rem]"
          }`}
        >
          {/* Simulated GPS road map contours & grid */}
          <div className="absolute left-[10%] top-[15%] h-24 w-56 -rotate-12 rounded-full border-8 border-blue-500/20 dark:border-blue-400/10" />
          <div className="absolute right-[12%] bottom-[15%] h-28 w-64 rotate-12 rounded-full border-8 border-green-500/20 dark:border-green-400/10" />

          {/* Dynamic route path line connecting Customer Breakdown and Mechanic */}
          <svg className="absolute inset-0 h-full w-full pointer-events-none">
            <line
              x1="28%"
              y1="62%"
              x2="72%"
              y2="32%"
              stroke="currentColor"
              strokeWidth="4"
              strokeDasharray="6 6"
              className="text-primary animate-pulse"
            />
          </svg>

          {/* Customer Breakdown Location Pin */}
          <div className="absolute left-[24%] bottom-[30%] flex flex-col items-center gap-1 z-10">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-red-600 text-white shadow-xl shadow-red-600/30 animate-bounce">
              <MapPin className="h-6 w-6" aria-hidden="true" />
            </div>
            <span className="rounded bg-background/90 px-2 py-0.5 text-[10px] font-bold text-foreground border shadow-sm backdrop-blur">
              Breakdown Location
            </span>
          </div>

          {/* Mechanic Current Live Location Pin */}
          <div className="absolute right-[22%] top-[25%] flex flex-col items-center gap-1 z-10">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-600 text-white shadow-xl shadow-emerald-600/30">
              <Wrench className="h-6 w-6" aria-hidden="true" />
            </div>
            <span className="rounded bg-background/90 px-2 py-0.5 text-[10px] font-bold text-foreground border shadow-sm backdrop-blur">
              Mechanic Location
            </span>
          </div>

          {/* Live Navigation Direction Indicator */}
          <div className="absolute left-[48%] top-[45%] grid h-9 w-9 place-items-center rounded-lg bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/30">
            <Navigation className="h-4 w-4 rotate-45" aria-hidden="true" />
          </div>

          {/* Live Map Overlay Panel */}
          <div className="glass-panel absolute bottom-4 left-4 right-4 rounded-lg p-3 sm:p-4 z-20">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-600 text-white shadow-md">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-foreground sm:text-sm">
                    {mechanicName} ({status})
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {customerLocation?.address || "Indiranagar, Bengaluru"} • {distanceStr} away
                  </p>
                </div>
              </div>
              <Badge variant="amber">ETA: {eta}</Badge>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
