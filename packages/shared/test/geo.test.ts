import { describe, expect, it } from "vitest";
import {
  RAIS_BUSINESS_INFO,
  calculateHaversineDistanceKm,
  evaluateFrozenZone,
  isValidIndianPincode,
} from "../src/index";

describe("RAIS geo & PIN validation helpers", () => {
  it("validates 6-digit Indian PIN codes correctly", () => {
    expect(isValidIndianPincode("516269")).toBe(true);
    expect(isValidIndianPincode("500001")).toBe(true);
    expect(isValidIndianPincode("016269")).toBe(false);
    expect(isValidIndianPincode("51626")).toBe(false);
    expect(isValidIndianPincode("51626A")).toBe(false);
  });

  it("computes 0 km at RAIS origin (Rayachoty 516269)", () => {
    const distance = calculateHaversineDistanceKm(
      RAIS_BUSINESS_INFO.coordinates,
      RAIS_BUSINESS_INFO.coordinates,
    );
    expect(distance).toBe(0);
  });

  it("accepts Kadapa (~46.4 km) and rejects Tirupati (~86.1 km) for 50 km frozen zone", () => {
    const kadapa = evaluateFrozenZone({
      origin: RAIS_BUSINESS_INFO.coordinates,
      destination: { latitude: 14.4698, longitude: 78.824 },
      radiusKm: 50,
      temporarilyPaused: false,
    });
    expect(kadapa.eligible).toBe(true);
    expect(kadapa.distanceKm).toBeLessThanOrEqual(50);
    expect(kadapa.reason).toBe("WITHIN_RADIUS");

    const tirupati = evaluateFrozenZone({
      origin: RAIS_BUSINESS_INFO.coordinates,
      destination: { latitude: 13.6355, longitude: 79.4199 },
      radiusKm: 50,
      temporarilyPaused: false,
    });
    expect(tirupati.eligible).toBe(false);
    expect(tirupati.distanceKm).toBeGreaterThan(50);
    expect(tirupati.reason).toBe("OUTSIDE_RADIUS");
  });

  it("blocks frozen zone when temporarily paused by admin even at 0 km", () => {
    const paused = evaluateFrozenZone({
      origin: RAIS_BUSINESS_INFO.coordinates,
      destination: RAIS_BUSINESS_INFO.coordinates,
      radiusKm: 50,
      temporarilyPaused: true,
    });
    expect(paused.eligible).toBe(false);
    expect(paused.reason).toBe("TEMPORARILY_PAUSED");
  });
});
