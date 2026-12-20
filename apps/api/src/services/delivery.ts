import {
  calculateHaversineDistanceKm,
  evaluateFrozenZone,
  isValidIndianPincode,
  type DeliveryCheckResult,
  type PincodeQuickOption,
} from "@rais/shared";

interface DeliverySettingsRow {
  origin_name: string;
  origin_address: string;
  origin_pincode: string;
  origin_lat: number;
  origin_lng: number;
  frozen_radius_km: number;
  frozen_base_charge_paise: number;
  frozen_free_above_paise: number | null;
  frozen_eta_text: string;
  frozen_temporarily_paused: number;
}

interface PincodeRow {
  pincode: string;
  city: string;
  district: string;
  state: string;
  zone_code: "LOCAL_AP_TG" | "SOUTH_INDIA" | "REST_OF_INDIA";
  latitude: number;
  longitude: number;
  packaging_serviceable: number;
  cod_available: number;
}

interface ShippingRuleRow {
  id: string;
  name: string;
  zone_code: string;
  base_charge_paise: number;
  free_above_paise: number | null;
  estimated_days_min: number;
  estimated_days_max: number;
}

export async function getDeliverySettings(
  db: D1Database,
): Promise<DeliverySettingsRow> {
  const row = await db
    .prepare(
      `SELECT origin_name, origin_address, origin_pincode, origin_lat, origin_lng,
              frozen_radius_km, frozen_base_charge_paise, frozen_free_above_paise,
              frozen_eta_text, frozen_temporarily_paused
       FROM delivery_settings
       WHERE id = 1`,
    )
    .first<DeliverySettingsRow>();

  if (!row) {
    throw new Error("delivery_settings row (id = 1) is not configured in D1");
  }

  return row;
}

export async function checkDeliveryByPincode(
  db: D1Database,
  rawPincode: string,
): Promise<DeliveryCheckResult> {
  const pincode = rawPincode.trim();
  if (!isValidIndianPincode(pincode)) {
    throw new Error("Invalid 6-digit Indian PIN code");
  }

  const settings = await getDeliverySettings(db);
  const pinRow = await db
    .prepare(
      `SELECT pincode, city, district, state, zone_code, latitude, longitude,
              packaging_serviceable, cod_available
       FROM pincode_directory
       WHERE pincode = ?`,
    )
    .bind(pincode)
    .first<PincodeRow>();

  if (!pinRow) {
    return {
      pincode,
      foundInDirectory: false,
      location: null,
      origin: {
        name: settings.origin_name,
        pincode: settings.origin_pincode,
        latitude: settings.origin_lat,
        longitude: settings.origin_lng,
        frozenRadiusKm: settings.frozen_radius_km,
      },
      distanceKm: null,
      packaging: {
        serviceable: false,
        status: "UNVERIFIED_PINCODE",
        codAvailable: false,
        baseChargePaise: null,
        freeAbovePaise: null,
        estimatedDeliveryText: "Requires PIN directory verification",
        message:
          "This PIN code is not yet covered in the standard courier directory. Please verify your PIN or call RAIS Agencies on 9347453135.",
      },
      frozen: {
        eligible: false,
        status: "COORDINATES_REQUIRED",
        chargePaise: null,
        freeAbovePaise: null,
        estimatedDeliveryText: null,
        message: `Frozen delivery requires exact destination coordinates to verify the ${settings.frozen_radius_km} km Rayachoty radius.`,
      },
    };
  }

  const shippingRule = await db
    .prepare(
      `SELECT id, name, zone_code, base_charge_paise, free_above_paise,
              estimated_days_min, estimated_days_max
       FROM shipping_rules
       WHERE zone_code = ? AND is_active = 1
       ORDER BY min_weight_grams ASC
       LIMIT 1`,
    )
    .bind(pinRow.zone_code)
    .first<ShippingRuleRow>();

  const frozenEval = evaluateFrozenZone({
    origin: {
      latitude: settings.origin_lat,
      longitude: settings.origin_lng,
    },
    destination: {
      latitude: pinRow.latitude,
      longitude: pinRow.longitude,
    },
    radiusKm: settings.frozen_radius_km,
    temporarilyPaused: settings.frozen_temporarily_paused === 1,
  });

  const packagingServiceable = pinRow.packaging_serviceable === 1;
  const etaText = shippingRule
    ? `${shippingRule.estimated_days_min}–${shippingRule.estimated_days_max} business days`
    : "Calculated at dispatch";

  let frozenStatus: DeliveryCheckResult["frozen"]["status"] = "ELIGIBLE";
  let frozenMessage = `Eligible for RAIS local cold-chain delivery (${frozenEval.distanceKm} km from Rayachoty, within ${frozenEval.radiusKm} km radius).`;

  if (frozenEval.reason === "TEMPORARILY_PAUSED") {
    frozenStatus = "TEMPORARILY_PAUSED";
    frozenMessage =
      "Frozen food deliveries are temporarily paused by RAIS Admin. Packaging orders remain available.";
  } else if (frozenEval.reason === "OUTSIDE_RADIUS") {
    frozenStatus = "OUTSIDE_50KM_RADIUS";
    frozenMessage = `${pinRow.city} (${pinRow.pincode}) is ${frozenEval.distanceKm} km from RAIS Agencies, outside the ${frozenEval.radiusKm} km cold-chain radius. Frozen items cannot be shipped via courier.`;
  }

  return {
    pincode: pinRow.pincode,
    foundInDirectory: true,
    location: {
      city: pinRow.city,
      district: pinRow.district,
      state: pinRow.state,
      zoneCode: pinRow.zone_code,
    },
    origin: {
      name: settings.origin_name,
      pincode: settings.origin_pincode,
      latitude: settings.origin_lat,
      longitude: settings.origin_lng,
      frozenRadiusKm: settings.frozen_radius_km,
    },
    distanceKm: frozenEval.distanceKm,
    packaging: {
      serviceable: packagingServiceable,
      status: packagingServiceable ? "SERVICEABLE" : "NOT_SERVICEABLE",
      codAvailable: pinRow.cod_available === 1,
      baseChargePaise: shippingRule ? shippingRule.base_charge_paise : null,
      freeAbovePaise: shippingRule ? shippingRule.free_above_paise : null,
      estimatedDeliveryText: etaText,
      message: packagingServiceable
        ? `Courier shipping available to ${pinRow.city}, ${pinRow.state} (${etaText}).`
        : `Packaging courier service is currently unavailable for ${pinRow.pincode}.`,
    },
    frozen: {
      eligible: frozenEval.eligible,
      status: frozenStatus,
      chargePaise: frozenEval.eligible
        ? settings.frozen_base_charge_paise
        : null,
      freeAbovePaise: frozenEval.eligible
        ? settings.frozen_free_above_paise
        : null,
      estimatedDeliveryText: frozenEval.eligible
        ? settings.frozen_eta_text
        : null,
      message: frozenMessage,
    },
  };
}

export async function listVerifiedPincodes(
  db: D1Database,
): Promise<PincodeQuickOption[]> {
  const settings = await getDeliverySettings(db);
  const { results } = await db
    .prepare(
      `SELECT pincode, city, district, state, zone_code, latitude, longitude,
              packaging_serviceable, cod_available
       FROM pincode_directory
       ORDER BY pincode ASC`,
    )
    .all<PincodeRow>();

  return results
    .map((row) => {
      const distanceKm = calculateHaversineDistanceKm(
        { latitude: settings.origin_lat, longitude: settings.origin_lng },
        { latitude: row.latitude, longitude: row.longitude },
      );
      return {
        pincode: row.pincode,
        city: row.city,
        district: row.district,
        state: row.state,
        distanceKm,
        frozenEligible:
          settings.frozen_temporarily_paused === 0 &&
          distanceKm <= settings.frozen_radius_km,
        packagingServiceable: row.packaging_serviceable === 1,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
