import { INDIAN_PINCODE_REGEX } from "./constants";

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

const EARTH_RADIUS_KM = 6371.0088;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Computes straight-line great-circle distance in kilometers using the Haversine formula.
 */
export function calculateHaversineDistanceKm(
  origin: GeoPoint,
  destination: GeoPoint,
): number {
  const dLat = toRadians(destination.latitude - origin.latitude);
  const dLng = toRadians(destination.longitude - origin.longitude);
  const lat1 = toRadians(origin.latitude);
  const lat2 = toRadians(destination.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export function isValidIndianPincode(pincode: string): boolean {
  return INDIAN_PINCODE_REGEX.test(pincode.trim());
}

export interface FrozenZoneEvaluation {
  eligible: boolean;
  distanceKm: number;
  radiusKm: number;
  reason:
    | "WITHIN_RADIUS"
    | "OUTSIDE_RADIUS"
    | "TEMPORARILY_PAUSED";
}

export function evaluateFrozenZone(params: {
  origin: GeoPoint;
  destination: GeoPoint;
  radiusKm: number;
  temporarilyPaused: boolean;
}): FrozenZoneEvaluation {
  const distanceKm = calculateHaversineDistanceKm(
    params.origin,
    params.destination,
  );

  if (params.temporarilyPaused) {
    return {
      eligible: false,
      distanceKm,
      radiusKm: params.radiusKm,
      reason: "TEMPORARILY_PAUSED",
    };
  }

  return {
    eligible: distanceKm <= params.radiusKm,
    distanceKm,
    radiusKm: params.radiusKm,
    reason: distanceKm <= params.radiusKm ? "WITHIN_RADIUS" : "OUTSIDE_RADIUS",
  };
}
