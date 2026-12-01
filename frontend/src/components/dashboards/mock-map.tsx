import { MapPin, Navigation, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Coordinates = [number, number];

type MockMapProps = {
  title?: string;
  eta?: string;
  compact?: boolean;
  customerLocation?: {
    address?: string;
    coordinates?: Coordinates;
  };
  mechanicLocation?: {
    address?: string;
    coordinates?: Coordinates;
    updatedAt?: string;
  };
  mechanicName?: string;
  status?: string;
};

function isCoordinates(value?: Coordinates): value is Coordinates {
  return Boolean(value && value.length === 2 && Number.isFinite(value[0]) && Number.isFinite(value[1]));
}

function calculateDistance(from?: Coordinates, to?: Coordinates): string | null {
  if (!isCoordinates(from) || !isCoordinates(to)) return null;
  const [lng1, lat1] = from;
  const [lng2, lat2] = to;
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = radians(lat2 - lat1);
  const dLng = radians(lng2 - lng1);
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLng / 2) ** 2;
  return `${(6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))).toFixed(1)} km`;
}

function mapEmbedUrl(customer?: Coordinates, mechanic?: Coordinates) {
  const points = [customer, mechanic].filter(isCoordinates);
  if (!points.length) return null;
  const longitudes = points.map(([longitude]) => longitude);
  const latitudes = points.map(([, latitude]) => latitude);
  const margin = 0.01;
  const west = Math.min(...longitudes) - margin;
  const east = Math.max(...longitudes) + margin;
  const south = Math.min(...latitudes) - margin;
  const north = Math.max(...latitudes) + margin;
  const marker = mechanic || customer;
  const bbox = [west, south, east, north].join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${marker![1]},${marker![0]}`;
}

export function MockMap({
  title = "Assistance location",
  eta,
  compact = false,
  customerLocation,
  mechanicLocation,
  mechanicName = "Assigned mechanic",
  status = "Waiting for mechanic",
}: MockMapProps) {
  const customerCoordinates = customerLocation?.coordinates;
  const mechanicCoordinates = mechanicLocation?.coordinates;
  const mapUrl = mapEmbedUrl(customerCoordinates, mechanicCoordinates);
  const distance = calculateDistance(customerCoordinates, mechanicCoordinates);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{title}</CardTitle>
        <Badge variant={mechanicCoordinates ? "green" : "neutral"}>
          {mechanicCoordinates ? "Location available" : "Location unavailable"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        <div className={`overflow-hidden rounded-lg border bg-blue-50 ${compact ? "h-64" : "h-96"}`}>
          {mapUrl ? (
            <iframe
              title="Map showing the latest available assistance coordinates"
              src={mapUrl}
              className="h-full w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
              <MapPin className="h-7 w-7 text-primary" />
              <p>Map unavailable until coordinates are shared.</p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white p-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Wrench className="h-4 w-4 shrink-0 text-primary" />{mechanicName} · {status}
            </p>
            <p className="mt-1 flex items-start gap-2 text-xs text-muted-foreground">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{customerLocation?.address || "Customer address unavailable"}</span>
            </p>
            {mechanicLocation?.updatedAt ? (
              <p className="mt-1 text-[11px] text-muted-foreground">
                Location updated {new Date(mechanicLocation.updatedAt).toLocaleTimeString()}
              </p>
            ) : null}
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p className="flex items-center justify-end gap-1"><Navigation className="h-3.5 w-3.5" />{distance ? `${distance} apart` : "Distance unavailable"}</p>
            {eta ? <p className="mt-1">ETA: {eta}</p> : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
