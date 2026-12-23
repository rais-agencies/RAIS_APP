import { Hono } from "hono";
import { z } from "zod";
import { INDIAN_PINCODE_REGEX, type CustomerAddress } from "@rais/shared";
import { getClientIpHash, recordAuditLog } from "../lib/audit";
import { generateId } from "../lib/crypto";
import { requireAuth } from "../middleware/auth";
import { queryCatalogItemsByIds } from "../services/catalog";
import {
  listUserNotifications,
  markNotificationsRead,
  recordRecentlyViewed,
} from "../services/nexus";
import type { AppEnv } from "../types";

export const accountRoutes = new Hono<AppEnv>();

accountRoutes.use("*", requireAuth);

interface AddressRow {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  district: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  is_default: number;
}

function mapAddressRow(row: AddressRow): CustomerAddress {
  return {
    id: row.id,
    label: row.label,
    recipientName: row.recipient_name,
    phone: row.phone,
    line1: row.line1,
    line2: row.line2,
    landmark: row.landmark,
    city: row.city,
    district: row.district,
    state: row.state,
    pincode: row.pincode,
    latitude: row.latitude,
    longitude: row.longitude,
    isDefault: row.is_default === 1,
  };
}

accountRoutes.get("/", async (c) => {
  const auth = c.get("auth")!;
  const [addressRes, wishlistRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, label, recipient_name, phone, line1, line2, landmark,
              city, district, state, pincode, latitude, longitude, is_default
       FROM addresses
       WHERE user_id = ?
       ORDER BY is_default DESC, created_at DESC`,
    )
      .bind(auth.user.id)
      .all<AddressRow>(),
    c.env.DB.prepare(
      `SELECT product_id FROM wishlists WHERE user_id = ? ORDER BY created_at DESC`,
    )
      .bind(auth.user.id)
      .all<{ product_id: string }>(),
  ]);

  return c.json({
    ok: true,
    data: {
      user: auth.user,
      wholesaleApplication: auth.wholesaleApplication,
      addresses: addressRes.results.map(mapAddressRow),
      wishlistProductIds: wishlistRes.results.map((w) => w.product_id),
    },
  });
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  preferredLanguage: z.enum(["en", "te", "hi"]).optional(),
  themeMode: z.enum(["light", "dark"]).optional(),
  notifOrders: z.boolean().optional(),
  notifOffers: z.boolean().optional(),
});

accountRoutes.patch("/", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid profile" },
      400,
    );
  }

  const nextLang = parsed.data.preferredLanguage ?? auth.user.preferredLanguage;
  const profileLang = nextLang === "hi" ? "en" : nextLang;

  await c.env.DB.prepare(
    `INSERT INTO customer_profiles (user_id, full_name, preferred_language)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       full_name = excluded.full_name,
       preferred_language = excluded.preferred_language,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  )
    .bind(auth.user.id, parsed.data.fullName, profileLang)
    .run();

  try {
    await c.env.DB.prepare(
      `INSERT INTO customer_preferences (user_id, ui_language, theme_mode, notif_orders, notif_offers)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         ui_language = excluded.ui_language,
         theme_mode = COALESCE(?, theme_mode),
         notif_orders = COALESCE(?, notif_orders),
         notif_offers = COALESCE(?, notif_offers),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    )
      .bind(
        auth.user.id,
        nextLang,
        parsed.data.themeMode ?? "light",
        parsed.data.notifOrders === false ? 0 : 1,
        parsed.data.notifOffers === false ? 0 : 1,
        parsed.data.themeMode ?? null,
        parsed.data.notifOrders !== undefined
          ? parsed.data.notifOrders
            ? 1
            : 0
          : null,
        parsed.data.notifOffers !== undefined
          ? parsed.data.notifOffers
            ? 1
            : 0
          : null,
      )
      .run();
  } catch {
    // Best-effort preference table write
  }

  return c.json({
    ok: true,
    data: {
      fullName: parsed.data.fullName,
      preferredLanguage: nextLang,
    },
  });
});

const addressCreateSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Delivery"),
  recipientName: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9][0-9]{9}$/, "Enter a valid 10-digit Indian mobile number"),
  line1: z.string().trim().min(4).max(160),
  line2: z.string().trim().max(120).optional(),
  landmark: z.string().trim().max(100).optional(),
  city: z.string().trim().min(2).max(60),
  district: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pincode: z
    .string()
    .trim()
    .regex(INDIAN_PINCODE_REGEX, "Enter a valid 6-digit Indian PIN code"),
  isDefault: z.boolean().optional(),
});

accountRoutes.post("/addresses", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = addressCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid address details",
      },
      400,
    );
  }

  const pinLookup = await c.env.DB.prepare(
    `SELECT latitude, longitude FROM pincode_directory WHERE pincode = ? LIMIT 1`,
  )
    .bind(parsed.data.pincode)
    .first<{ latitude: number; longitude: number }>();

  const addressId = generateId("adr");
  const isDefault = parsed.data.isDefault ? 1 : 0;

  const statements: D1PreparedStatement[] = [];
  if (isDefault === 1) {
    statements.push(
      c.env.DB.prepare(`UPDATE addresses SET is_default = 0 WHERE user_id = ?`).bind(
        auth.user.id,
      ),
    );
  }

  statements.push(
    c.env.DB.prepare(
      `INSERT INTO addresses (
        id, user_id, label, recipient_name, phone, line1, line2, landmark,
        city, district, state, pincode, latitude, longitude, is_default
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      addressId,
      auth.user.id,
      parsed.data.label,
      parsed.data.recipientName,
      parsed.data.phone,
      parsed.data.line1,
      parsed.data.line2 || null,
      parsed.data.landmark || null,
      parsed.data.city,
      parsed.data.district,
      parsed.data.state,
      parsed.data.pincode,
      pinLookup?.latitude ?? null,
      pinLookup?.longitude ?? null,
      isDefault,
    ),
  );

  await c.env.DB.batch(statements);

  return c.json(
    {
      ok: true,
      data: {
        id: addressId,
        label: parsed.data.label,
        recipientName: parsed.data.recipientName,
        phone: parsed.data.phone,
        line1: parsed.data.line1,
        line2: parsed.data.line2 || null,
        landmark: parsed.data.landmark || null,
        city: parsed.data.city,
        district: parsed.data.district,
        state: parsed.data.state,
        pincode: parsed.data.pincode,
        latitude: pinLookup?.latitude ?? null,
        longitude: pinLookup?.longitude ?? null,
        isDefault: isDefault === 1,
      },
    },
    201,
  );
});

accountRoutes.post("/addresses/:id/default", async (c) => {
  const auth = c.get("auth")!;
  const id = c.req.param("id");
  const existing = await c.env.DB.prepare(
    `SELECT id FROM addresses WHERE id = ? AND user_id = ? LIMIT 1`,
  )
    .bind(id, auth.user.id)
    .first<{ id: string }>();
  if (!existing) {
    return c.json({ ok: false, error: "Address not found" }, 404);
  }
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE addresses SET is_default = 0 WHERE user_id = ?`).bind(
      auth.user.id,
    ),
    c.env.DB.prepare(
      `UPDATE addresses SET is_default = 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND user_id = ?`,
    ).bind(id, auth.user.id),
  ]);
  return c.json({ ok: true, data: { updated: true } });
});

accountRoutes.delete("/addresses/:id", async (c) => {
  const auth = c.get("auth")!;
  const id = c.req.param("id");
  await c.env.DB.prepare(`DELETE FROM addresses WHERE id = ? AND user_id = ?`)
    .bind(id, auth.user.id)
    .run();
  return c.json({ ok: true, data: { deleted: true } });
});

accountRoutes.get("/wishlist", async (c) => {
  const auth = c.get("auth")!;
  const { results } = await c.env.DB.prepare(
    `SELECT product_id FROM wishlists WHERE user_id = ? ORDER BY created_at DESC`,
  )
    .bind(auth.user.id)
    .all<{ product_id: string }>();

  const ids = results.map((r) => r.product_id);
  const items = await queryCatalogItemsByIds(c.env.DB, ids, {
    wholesaleApproved: auth.user.wholesaleApproved,
    userId: auth.user.id,
  });

  return c.json({ ok: true, data: { items } });
});

accountRoutes.post("/wishlist/:productId", async (c) => {
  const auth = c.get("auth")!;
  const productId = c.req.param("productId");

  const prod = await c.env.DB.prepare(
    `SELECT id FROM products WHERE id = ? AND is_active = 1 LIMIT 1`,
  )
    .bind(productId)
    .first<{ id: string }>();

  if (!prod) {
    return c.json({ ok: false, error: "Product not found" }, 404);
  }

  await c.env.DB.prepare(
    `INSERT OR IGNORE INTO wishlists (user_id, product_id) VALUES (?, ?)`,
  )
    .bind(auth.user.id, productId)
    .run();

  return c.json({ ok: true, data: { saved: true, productId } });
});

accountRoutes.delete("/wishlist/:productId", async (c) => {
  const auth = c.get("auth")!;
  const productId = c.req.param("productId");
  await c.env.DB.prepare(
    `DELETE FROM wishlists WHERE user_id = ? AND product_id = ?`,
  )
    .bind(auth.user.id, productId)
    .run();

  return c.json({ ok: true, data: { saved: false, productId } });
});

const deletionSchema = z.object({
  reason: z.string().trim().max(400).optional(),
});

accountRoutes.post("/deletion-request", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = deletionSchema.safeParse(body);
  const reason = parsed.success ? parsed.data.reason ?? null : null;
  const reqId = generateId("del");
  const ipHash = await getClientIpHash(c.req.raw);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO account_deletion_requests (id, user_id, reason, status)
       VALUES (?, ?, ?, 'PENDING')`,
    ).bind(reqId, auth.user.id, reason),
    c.env.DB.prepare(
      `UPDATE users SET status = 'PENDING_DELETION', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    ).bind(auth.user.id),
    c.env.DB.prepare(
      `UPDATE sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE user_id = ? AND revoked_at IS NULL`,
    ).bind(auth.user.id),
  ]);

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "ACCOUNT_DELETION_REQUESTED",
    entityType: "user",
    entityId: auth.user.id,
    after: { requestId: reqId, reason },
    ipHash,
  });

  return c.json({
    ok: true,
    data: {
      requestId: reqId,
      status: "PENDING",
      message: "Account deletion request submitted and active sessions signed out.",
    },
  });
});

// Notifications, Recently Viewed & Device Token Registration
accountRoutes.get("/notifications", async (c) => {
  const auth = c.get("auth")!;
  const data = await listUserNotifications(c.env.DB, auth.user.id);
  return c.json({ ok: true, data });
});

accountRoutes.patch("/notifications/read", async (c) => {
  const auth = c.get("auth")!;
  const body = (await c.req.json().catch(() => ({}))) as { id?: string };
  await markNotificationsRead(c.env.DB, auth.user.id, body?.id);
  return c.json({ ok: true, data: { updated: true } });
});

accountRoutes.post("/recently-viewed/:productId", async (c) => {
  const auth = c.get("auth")!;
  const productId = c.req.param("productId");
  await recordRecentlyViewed(c.env.DB, auth.user.id, productId);
  return c.json({ ok: true, data: { recorded: true } });
});

const deviceTokenSchema = z.object({
  platform: z.enum(["android", "ios", "web"]),
  fcmToken: z.string().trim().min(10).max(512),
});

accountRoutes.post("/device-token", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = deviceTokenSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid device token" }, 400);
  }
  try {
    await c.env.DB.prepare(
      `INSERT INTO device_tokens (id, user_id, platform, fcm_token)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(fcm_token) DO UPDATE SET
         user_id = excluded.user_id,
         platform = excluded.platform,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    )
      .bind(
        generateId("dev"),
        auth.user.id,
        parsed.data.platform,
        parsed.data.fcmToken,
      )
      .run();
  } catch {
    // Non-fatal
  }
  return c.json({ ok: true, data: { registered: true } });
});
