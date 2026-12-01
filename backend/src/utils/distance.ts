export type CoordinatePair = [number, number];
const LOCATION_MAX_AGE_MS = 2 * 60 * 1000;

export function isValidCoordinates(value?: number[] | null): value is CoordinatePair {
  return Boolean(
    value &&
    value.length === 2 &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1]) &&
    Math.abs(value[0]) <= 180 &&
    Math.abs(value[1]) <= 90,
  );
}

export function distanceInKm(from?: number[] | null, to?: number[] | null) {
  if (!isValidCoordinates(from) || !isValidCoordinates(to)) return null;
  const [fromLng, fromLat] = from;
  const [toLng, toLat] = to;
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latDistance = radians(toLat - fromLat);
  const lngDistance = radians(toLng - fromLng);
  const value =
    Math.sin(latDistance / 2) ** 2 +
    Math.cos(radians(fromLat)) * Math.cos(radians(toLat)) * Math.sin(lngDistance / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export function calculateApproximateAmount(distanceKm: number, baseFee: number, perKilometerRate: number) {
  return Math.round((baseFee + distanceKm * perKilometerRate) * 100) / 100;
}

export function getFreshCoordinates(location?: {
  coordinates?: number[] | null;
  updatedAt?: Date | string | null;
} | null) {
  if (!location?.updatedAt || !isValidCoordinates(location.coordinates)) return undefined;
  const updatedAt = new Date(location.updatedAt).getTime();
  const age = Date.now() - updatedAt;
  if (!Number.isFinite(updatedAt) || age < 0 || age > LOCATION_MAX_AGE_MS) return undefined;
  return location.coordinates;
}
