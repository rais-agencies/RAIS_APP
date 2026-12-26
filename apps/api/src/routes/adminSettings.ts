import { Hono } from "hono";
import { z } from "zod";
import {
  INDIAN_PINCODE_REGEX,
  type AdminCouponRecord,
  type AdminCustomerRecord,
  type AdminDeliveryConfig,
} from "@rais/shared";
import { getClientIpHash, recordAuditLog } from "../lib/audit";
import { generateId } from "../lib/crypto";
import { deriveFallbackCustomerCode } from "../services/billing";
import {
  getStorefrontSettings,
  purgeStorefrontHomeCache,
  updateStorefrontSettings,
} from "../services/merchandising";
import { listUserOrders } from "../services/orders";
import type { AppEnv } from "../types";

export const adminSettingsRoutes = new Hono<AppEnv>();

// --- Customers Management ---
adminSettingsRoutes.get("/customers", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT
       u.id, u.email, u.phone, u.role, u.account_type, u.status, u.created_at,
       cp.full_name,
       (SELECT status FROM business_applications ba WHERE ba.user_id = u.id ORDER BY ba.created_at DESC LIMIT 1) AS wholesale_status,
       (SELECT business_name FROM business_applications ba WHERE ba.user_id = u.id ORDER BY ba.created_at DESC LIMIT 1) AS business_name,
       COUNT(o.id) AS order_count,
       COALESCE(SUM(o.total_paise), 0) AS total_spent_paise
     FROM users u
     LEFT JOIN customer_profiles cp ON cp.user_id = u.id
     LEFT JOIN orders o ON o.user_id = u.id AND o.status NOT IN ('CANCELLED', 'REFUNDED')
     GROUP BY u.id
     ORDER BY u.created_at DESC`,
  ).all<any>();

  const extraByUserId = new Map<
    string,
    { customerCode: string | null; outstandingDuePaise: number }
  >();
  try {
    const extraRes = await c.env.DB.prepare(
      `SELECT u.id, u.customer_code,
              COALESCE((
                SELECT SUM(o2.total_paise) FROM orders o2
                WHERE o2.user_id = u.id
                  AND o2.status NOT IN ('CANCELLED', 'REFUNDED')
                  AND o2.payment_status IN ('PENDING', 'AWAITING_CONFIRMATION', 'FAILED')
              ), 0) + COALESCE((
                SELECT SUM(cle.amount_paise) FROM customer_ledger_entries cle
                WHERE cle.user_id = u.id
              ), 0) AS outstanding_due_paise
       FROM users u`,
    ).all<any>();
    for (const row of extraRes.results) {
      extraByUserId.set(row.id, {
        customerCode: row.customer_code ?? deriveFallbackCustomerCode(row.id),
        outstandingDuePaise: Math.max(0, Number(row.outstanding_due_paise ?? 0)),
      });
    }
  } catch {
    // Graceful fallback if ledger migration not yet applied in mock DB
  }

  const customers: AdminCustomerRecord[] = results.map((r) => {
    const extra = extraByUserId.get(r.id);
    return {
      id: r.id,
      email: r.email,
      phone: r.phone,
      fullName: r.full_name ?? r.email ?? r.phone ?? "Customer",
      role: r.role,
      accountType: r.account_type,
      status: r.status,
      wholesaleStatus: r.wholesale_status,
      businessName: r.business_name,
      orderCount: Number(r.order_count ?? 0),
      totalSpentPaise: Number(r.total_spent_paise ?? 0),
      customerCode: extra?.customerCode ?? deriveFallbackCustomerCode(r.id),
      outstandingDuePaise: extra?.outstandingDuePaise ?? 0,
      createdAt: r.created_at,
    };
  });

  return c.json({ ok: true, data: { customers } });
});

adminSettingsRoutes.get("/customers/:id/orders", async (c) => {
  const userId = c.req.param("id");
  const orders = await listUserOrders(c.env.DB, userId);
  return c.json({ ok: true, data: { orders } });
});

const customerStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

adminSettingsRoutes.patch("/customers/:id/status", async (c) => {
  const auth = c.get("auth")!;
  const targetUserId = c.req.param("id");
  if (targetUserId === auth.user.id) {
    return c.json(
      { ok: false, error: "You cannot suspend your own active admin account." },
      400,
    );
  }

  const body = await c.req.json().catch(() => null);
  const parsed = customerStatusSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid status" }, 400);
  }

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE users SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    ).bind(parsed.data.status, targetUserId),
  ];

  if (parsed.data.status === "SUSPENDED") {
    stmts.push(
      c.env.DB.prepare(
        `UPDATE sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE user_id = ? AND revoked_at IS NULL`,
      ).bind(targetUserId),
    );
  }

  await c.env.DB.batch(stmts);

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "CUSTOMER_STATUS_UPDATED",
    entityType: "user",
    entityId: targetUserId,
    after: { status: parsed.data.status },
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({ ok: true, data: { id: targetUserId, status: parsed.data.status } });
});

// --- Coupons Management ---
adminSettingsRoutes.get("/coupons", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM coupons ORDER BY created_at DESC`,
  ).all<any>();

  const coupons: AdminCouponRecord[] = results.map((r) => ({
    id: r.id,
    code: r.code,
    description: r.description,
    discountType: r.discount_type,
    discountValue: Number(r.discount_value),
    minOrderPaise: Number(r.min_order_paise),
    maxDiscountPaise: r.max_discount_paise,
    eligibleTier: r.eligible_tier,
    usageLimit: r.usage_limit,
    usedCount: Number(r.used_count),
    isActive: r.is_active === 1,
    createdAt: r.created_at,
  }));

  return c.json({ ok: true, data: { coupons } });
});

const couponCreateSchema = z.object({
  code: z.string().trim().toUpperCase().min(3).max(30),
  description: z.string().trim().max(240).default(""),
  discountType: z.enum(["PERCENT", "FLAT_PAISE"]),
  discountValue: z.coerce.number().int().min(1),
  minOrderInr: z.coerce.number().min(0).default(0),
  maxDiscountInr: z.coerce.number().min(0).nullable().optional(),
  eligibleTier: z.enum(["ALL", "RETAIL", "WHOLESALE"]).default("ALL"),
  usageLimit: z.coerce.number().int().min(1).nullable().optional(),
  isActive: z.boolean().default(true),
});

adminSettingsRoutes.post("/coupons", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = couponCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid coupon payload",
      },
      400,
    );
  }

  const d = parsed.data;
  if (d.discountType === "PERCENT" && d.discountValue > 90) {
    return c.json(
      { ok: false, error: "Percent discount cannot exceed 90%" },
      400,
    );
  }

  const storedDiscountValue =
    d.discountType === "FLAT_PAISE" ? d.discountValue * 100 : d.discountValue;

  const id = generateId("cpn");
  await c.env.DB.prepare(
    `INSERT INTO coupons (
      id, code, description, discount_type, discount_value,
      min_order_paise, max_discount_paise, eligible_tier, usage_limit, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET
      description = excluded.description,
      discount_type = excluded.discount_type,
      discount_value = excluded.discount_value,
      min_order_paise = excluded.min_order_paise,
      max_discount_paise = excluded.max_discount_paise,
      eligible_tier = excluded.eligible_tier,
      usage_limit = excluded.usage_limit,
      is_active = excluded.is_active,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  )
    .bind(
      id,
      d.code,
      d.description,
      d.discountType,
      storedDiscountValue,
      Math.round(d.minOrderInr * 100),
      d.maxDiscountInr ? Math.round(d.maxDiscountInr * 100) : null,
      d.eligibleTier,
      d.usageLimit ?? null,
      d.isActive ? 1 : 0,
    )
    .run();

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "COUPON_SAVED",
    entityType: "coupon",
    entityId: d.code,
    after: d,
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({ ok: true, data: { code: d.code } }, 201);
});

adminSettingsRoutes.patch("/coupons/:id/toggle", async (c) => {
  const auth = c.get("auth")!;
  const couponId = c.req.param("id");
  const row = await c.env.DB.prepare(
    `SELECT id, code, is_active FROM coupons WHERE id = ? LIMIT 1`,
  )
    .bind(couponId)
    .first<{ id: string; code: string; is_active: number }>();

  if (!row) {
    return c.json({ ok: false, error: "Coupon not found" }, 404);
  }

  const next = row.is_active === 1 ? 0 : 1;
  await c.env.DB.prepare(
    `UPDATE coupons SET is_active = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
  )
    .bind(next, couponId)
    .run();

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "COUPON_TOGGLED",
    entityType: "coupon",
    entityId: couponId,
    after: { code: row.code, isActive: next === 1 },
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({ ok: true, data: { id: couponId, isActive: next === 1 } });
});

// --- Delivery Settings, Shipping Rules & PIN Directory ---
adminSettingsRoutes.get("/delivery", async (c) => {
  const [settingsRow, rulesRes, pinRes] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM delivery_settings WHERE id = 1`).first<any>(),
    c.env.DB.prepare(`SELECT * FROM shipping_rules ORDER BY zone_code ASC`).all<any>(),
    c.env.DB.prepare(`SELECT * FROM pincode_directory ORDER BY pincode ASC`).all<any>(),
  ]);

  const payload: AdminDeliveryConfig = {
    settings: {
      originName: settingsRow.origin_name,
      originAddress: settingsRow.origin_address,
      originPincode: settingsRow.origin_pincode,
      originLat: Number(settingsRow.origin_lat),
      originLng: Number(settingsRow.origin_lng),
      frozenRadiusKm: Number(settingsRow.frozen_radius_km),
      frozenBaseChargePaise: Number(settingsRow.frozen_base_charge_paise),
      frozenFreeAbovePaise: settingsRow.frozen_free_above_paise,
      frozenEtaText: settingsRow.frozen_eta_text,
      frozenTemporarilyPaused: settingsRow.frozen_temporarily_paused === 1,
    },
    shippingRules: rulesRes.results.map((r) => ({
      id: r.id,
      name: r.name,
      zoneCode: r.zone_code,
      baseChargePaise: Number(r.base_charge_paise),
      perExtra500gPaise: Number(r.per_extra_500g_paise),
      freeAbovePaise: r.free_above_paise,
      estimatedDaysMin: Number(r.estimated_days_min),
      estimatedDaysMax: Number(r.estimated_days_max),
      isActive: r.is_active === 1,
    })),
    pincodes: pinRes.results.map((p) => ({
      pincode: p.pincode,
      city: p.city,
      district: p.district,
      state: p.state,
      zoneCode: p.zone_code,
      latitude: Number(p.latitude),
      longitude: Number(p.longitude),
      packagingServiceable: p.packaging_serviceable === 1,
      codAvailable: p.cod_available === 1,
    })),
  };

  return c.json({ ok: true, data: payload });
});

const deliverySettingsUpdateSchema = z.object({
  frozenRadiusKm: z.coerce.number().min(1).max(500),
  frozenBaseChargeInr: z.coerce.number().min(0),
  frozenFreeAboveInr: z.coerce.number().min(0).nullable().optional(),
  frozenEtaText: z.string().trim().min(3).max(200),
  frozenTemporarilyPaused: z.boolean(),
});

adminSettingsRoutes.put("/delivery/settings", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = deliverySettingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid delivery settings" }, 400);
  }

  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE delivery_settings SET
      frozen_radius_km = ?,
      frozen_base_charge_paise = ?,
      frozen_free_above_paise = ?,
      frozen_eta_text = ?,
      frozen_temporarily_paused = ?,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = 1`,
  )
    .bind(
      d.frozenRadiusKm,
      Math.round(d.frozenBaseChargeInr * 100),
      d.frozenFreeAboveInr !== null && d.frozenFreeAboveInr !== undefined
        ? Math.round(d.frozenFreeAboveInr * 100)
        : null,
      d.frozenEtaText,
      d.frozenTemporarilyPaused ? 1 : 0,
    )
    .run();

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "DELIVERY_SETTINGS_UPDATED",
    entityType: "delivery_settings",
    entityId: "1",
    after: d,
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({ ok: true, data: { updated: true } });
});

const shippingRuleSchema = z.object({
  baseChargeInr: z.coerce.number().min(0),
  perExtra500gInr: z.coerce.number().min(0),
  freeAboveInr: z.coerce.number().min(0).nullable().optional(),
  estimatedDaysMin: z.coerce.number().int().min(1),
  estimatedDaysMax: z.coerce.number().int().min(1),
  isActive: z.boolean(),
});

adminSettingsRoutes.put("/delivery/shipping-rules/:id", async (c) => {
  const auth = c.get("auth")!;
  const ruleId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = shippingRuleSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid shipping rule" }, 400);
  }

  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE shipping_rules SET
      base_charge_paise = ?,
      per_extra_500g_paise = ?,
      free_above_paise = ?,
      estimated_days_min = ?,
      estimated_days_max = ?,
      is_active = ?,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ?`,
  )
    .bind(
      Math.round(d.baseChargeInr * 100),
      Math.round(d.perExtra500gInr * 100),
      d.freeAboveInr !== null && d.freeAboveInr !== undefined
        ? Math.round(d.freeAboveInr * 100)
        : null,
      d.estimatedDaysMin,
      Math.max(d.estimatedDaysMax, d.estimatedDaysMin),
      d.isActive ? 1 : 0,
      ruleId,
    )
    .run();

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "SHIPPING_RULE_UPDATED",
    entityType: "shipping_rule",
    entityId: ruleId,
    after: d,
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({ ok: true, data: { id: ruleId, updated: true } });
});

const pincodeSchema = z.object({
  pincode: z.string().trim().regex(INDIAN_PINCODE_REGEX),
  city: z.string().trim().min(2).max(60),
  district: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  zoneCode: z.enum(["LOCAL_AP_TG", "SOUTH_INDIA", "REST_OF_INDIA"]),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  packagingServiceable: z.boolean().default(true),
  codAvailable: z.boolean().default(true),
});

adminSettingsRoutes.post("/delivery/pincodes", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = pincodeSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid PIN directory entry" }, 400);
  }

  const d = parsed.data;
  await c.env.DB.prepare(
    `INSERT INTO pincode_directory (
      pincode, city, district, state, zone_code, latitude, longitude,
      packaging_serviceable, cod_available
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(pincode) DO UPDATE SET
      city = excluded.city,
      district = excluded.district,
      state = excluded.state,
      zone_code = excluded.zone_code,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      packaging_serviceable = excluded.packaging_serviceable,
      cod_available = excluded.cod_available,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  )
    .bind(
      d.pincode,
      d.city,
      d.district,
      d.state,
      d.zoneCode,
      d.latitude,
      d.longitude,
      d.packagingServiceable ? 1 : 0,
      d.codAvailable ? 1 : 0,
    )
    .run();

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "PINCODE_DIRECTORY_SAVED",
    entityType: "pincode",
    entityId: d.pincode,
    after: d,
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({ ok: true, data: { pincode: d.pincode } }, 201);
});

// --- Homepage Merchandising Settings (Best Sellers & Deal of the Day) ---
adminSettingsRoutes.get("/storefront-settings", async (c) => {
  const settings = await getStorefrontSettings(c.env.DB);
  return c.json({ ok: true, data: settings });
});

const storefrontSettingsSchema = z.object({
  showBestSellers: z.boolean(),
  bestSellersTitle: z.string().trim().min(2).max(80),
  showDealOfTheDay: z.boolean(),
  dealOfDayTitle: z.string().trim().min(2).max(80),
  dealOfDaySubtitle: z.string().trim().max(160).default(""),
  dealOfDayBadge: z.string().trim().min(2).max(36),
  dealOfDayValidUntil: z.string().trim().max(60).nullable().optional(),
});

adminSettingsRoutes.put("/storefront-settings", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = storefrontSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Invalid storefront section settings",
      },
      400,
    );
  }

  const updated = await updateStorefrontSettings(c.env.DB, {
    showBestSellers: parsed.data.showBestSellers,
    bestSellersTitle: parsed.data.bestSellersTitle,
    showDealOfTheDay: parsed.data.showDealOfTheDay,
    dealOfDayTitle: parsed.data.dealOfDayTitle,
    dealOfDaySubtitle: parsed.data.dealOfDaySubtitle,
    dealOfDayBadge: parsed.data.dealOfDayBadge,
    dealOfDayValidUntil: parsed.data.dealOfDayValidUntil?.trim() || null,
  });

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "STOREFRONT_SETTINGS_UPDATED",
    entityType: "storefront_settings",
    entityId: "1",
    after: updated,
    ipHash: await getClientIpHash(c.req.raw),
  });

  await purgeStorefrontHomeCache(c.req.url);

  return c.json({ ok: true, data: updated });
});
