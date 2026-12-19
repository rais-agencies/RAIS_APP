import { describe, expect, it } from "vitest";
import { checkDeliveryByPincode } from "../src/services/delivery";

interface MockDataset {
  settings: Record<string, unknown>;
  pincodes: Record<string, Record<string, unknown>>;
  shippingRules: Record<string, Record<string, unknown>>;
}

function createMockD1(dataset: MockDataset): D1Database {
  return {
    prepare(sql: string) {
      let boundValues: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          boundValues = values;
          return stmt;
        },
        async first<T>() {
          if (sql.includes("FROM delivery_settings")) {
            return dataset.settings as T;
          }
          if (sql.includes("FROM pincode_directory")) {
            const pin = String(boundValues[0] ?? "");
            return (dataset.pincodes[pin] ?? null) as T | null;
          }
          if (sql.includes("FROM shipping_rules")) {
            const zone = String(boundValues[0] ?? "");
            return (dataset.shippingRules[zone] ?? null) as T | null;
          }
          return null;
        },
        async all<T>() {
          return { results: [] as T[], success: true, meta: {} as D1Meta };
        },
        async run() {
          return { success: true, meta: {} as D1Meta, results: [] };
        },
        async raw() {
          return [];
        },
      };
      return stmt as unknown as D1PreparedStatement;
    },
    async batch() {
      return [];
    },
    async exec() {
      return { count: 0, duration: 0 };
    },
    async dump() {
      return new ArrayBuffer(0);
    },
    withSession() {
      return createMockD1(dataset) as unknown as D1DatabaseSession;
    },
  } as unknown as D1Database;
}

const baseDataset: MockDataset = {
  settings: {
    origin_name: "RAIS Agencies, Rayachoty",
    origin_address: "Sundupalli Road, Rayachoty - 516269",
    origin_pincode: "516269",
    origin_lat: 14.0583,
    origin_lng: 78.7517,
    frozen_radius_km: 50,
    frozen_base_charge_paise: 4000,
    frozen_free_above_paise: 150000,
    frozen_eta_text: "Same-day local slot",
    frozen_temporarily_paused: 0,
  },
  pincodes: {
    "516269": {
      pincode: "516269",
      city: "Rayachoty",
      district: "Annamayya",
      state: "Andhra Pradesh",
      zone_code: "LOCAL_AP_TG",
      latitude: 14.0583,
      longitude: 78.7517,
      packaging_serviceable: 1,
      cod_available: 1,
    },
    "516001": {
      pincode: "516001",
      city: "Kadapa",
      district: "YSR Kadapa",
      state: "Andhra Pradesh",
      zone_code: "LOCAL_AP_TG",
      latitude: 14.4698,
      longitude: 78.824,
      packaging_serviceable: 1,
      cod_available: 1,
    },
    "517501": {
      pincode: "517501",
      city: "Tirupati",
      district: "Tirupati",
      state: "Andhra Pradesh",
      zone_code: "LOCAL_AP_TG",
      latitude: 13.6355,
      longitude: 79.4199,
      packaging_serviceable: 1,
      cod_available: 1,
    },
  },
  shippingRules: {
    LOCAL_AP_TG: {
      id: "sr-ap-tg",
      name: "AP & Telangana Surface",
      zone_code: "LOCAL_AP_TG",
      base_charge_paise: 6000,
      free_above_paise: 250000,
      estimated_days_min: 1,
      estimated_days_max: 3,
    },
  },
};

describe("Delivery serviceability & 50 km frozen rule", () => {
  it("approves both packaging and frozen at Rayachoty 516269", async () => {
    const db = createMockD1(baseDataset);
    const res = await checkDeliveryByPincode(db, "516269");
    expect(res.foundInDirectory).toBe(true);
    expect(res.distanceKm).toBe(0);
    expect(res.packaging.serviceable).toBe(true);
    expect(res.frozen.eligible).toBe(true);
    expect(res.frozen.status).toBe("ELIGIBLE");
  });

  it("approves Kadapa 516001 within 50 km", async () => {
    const db = createMockD1(baseDataset);
    const res = await checkDeliveryByPincode(db, "516001");
    expect(res.distanceKm).toBeLessThanOrEqual(50);
    expect(res.frozen.eligible).toBe(true);
  });

  it("allows packaging but rejects frozen for Tirupati 517501 outside 50 km", async () => {
    const db = createMockD1(baseDataset);
    const res = await checkDeliveryByPincode(db, "517501");
    expect(res.distanceKm).toBeGreaterThan(50);
    expect(res.packaging.serviceable).toBe(true);
    expect(res.frozen.eligible).toBe(false);
    expect(res.frozen.status).toBe("OUTSIDE_50KM_RADIUS");
  });

  it("does not assume unknown PIN codes are serviceable", async () => {
    const db = createMockD1(baseDataset);
    const res = await checkDeliveryByPincode(db, "888888");
    expect(res.foundInDirectory).toBe(false);
    expect(res.packaging.serviceable).toBe(false);
    expect(res.packaging.status).toBe("UNVERIFIED_PINCODE");
    expect(res.frozen.eligible).toBe(false);
    expect(res.frozen.status).toBe("COORDINATES_REQUIRED");
  });

  it("respects admin temporary frozen pause even at Rayachoty 516269", async () => {
    const pausedDb = createMockD1({
      ...baseDataset,
      settings: {
        ...baseDataset.settings,
        frozen_temporarily_paused: 1,
      },
    });
    const res = await checkDeliveryByPincode(pausedDb, "516269");
    expect(res.packaging.serviceable).toBe(true);
    expect(res.frozen.eligible).toBe(false);
    expect(res.frozen.status).toBe("TEMPORARILY_PAUSED");
  });
});
