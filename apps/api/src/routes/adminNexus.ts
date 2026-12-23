import { Hono } from "hono";
import { z } from "zod";
import { getClientIpHash, recordAuditLog } from "../lib/audit";
import { generateId } from "../lib/crypto";
import { requireAdminScope } from "../middleware/auth";
import { createUserNotification } from "../services/nexus";
import type { AppEnv } from "../types";

export const adminNexusRoutes = new Hono<AppEnv>();

// --- Promotions / Editorial Campaigns Management ---
adminNexusRoutes.get(
  "/promotions",
  requireAdminScope(["SUPER_ADMIN", "MANAGER", "INVENTORY_STAFF"]),
  async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT id, title, subtitle, badge_text, image_url, target_url, cta_label,
              terms_text, fulfilment_scope, starts_at, ends_at, sort_order, is_active
       FROM promotions
       ORDER BY sort_order ASC, created_at DESC`,
    ).all<any>();

    return c.json({
      ok: true,
      data: {
        items: results.map((r) => ({
          id: r.id,
          title: r.title,
          subtitle: r.subtitle,
          badgeText: r.badge_text,
          imageUrl: r.image_url,
          targetUrl: r.target_url,
          ctaLabel: r.cta_label,
          termsText: r.terms_text,
          fulfilmentScope: r.fulfilment_scope,
          startsAt: r.starts_at,
          endsAt: r.ends_at,
          isActive: r.is_active === 1,
        })),
      },
    });
  },
);

const promoCreateSchema = z.object({
  title: z.string().trim().min(3).max(120),
  subtitle: z.string().trim().min(5).max(240),
  badgeText: z.string().trim().min(2).max(40).default("OFFER"),
  imageUrl: z.string().trim().max(400).optional().nullable(),
  targetUrl: z.string().trim().min(1).max(200).default("/catalog?tag=offers"),
  ctaLabel: z.string().trim().min(2).max(40).default("Shop Offer"),
  termsText: z.string().trim().max(300).default("Standard RAIS delivery rules apply."),
  fulfilmentScope: z
    .enum(["ALL", "NATIONAL_PACKAGING", "LOCAL_FROZEN"])
    .default("ALL"),
  endsAt: z.string().trim().max(50).optional().nullable(),
});

adminNexusRoutes.post(
  "/promotions",
  requireAdminScope(["SUPER_ADMIN", "MANAGER"]),
  async (c) => {
    const auth = c.get("auth")!;
    const body = await c.req.json().catch(() => null);
    const parsed = promoCreateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid campaign" },
        400,
      );
    }

    const promoId = generateId("promo");
    const d = parsed.data;
    await c.env.DB.prepare(
      `INSERT INTO promotions (
        id, title, subtitle, badge_text, image_url, target_url, cta_label,
        terms_text, fulfilment_scope, starts_at, ends_at, sort_order, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), ?, 0, 1)`,
    )
      .bind(
        promoId,
        d.title,
        d.subtitle,
        d.badgeText,
        d.imageUrl || null,
        d.targetUrl,
        d.ctaLabel,
        d.termsText,
        d.fulfilmentScope,
        d.endsAt || null,
      )
      .run();

    await recordAuditLog(c.env.DB, {
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: "PROMOTION_CREATED",
      entityType: "promotion",
      entityId: promoId,
      after: d,
      ipHash: await getClientIpHash(c.req.raw),
    });

    return c.json({ ok: true, data: { id: promoId } }, 201);
  },
);

adminNexusRoutes.patch(
  "/promotions/:id/toggle",
  requireAdminScope(["SUPER_ADMIN", "MANAGER"]),
  async (c) => {
    const id = c.req.param("id");
    const row = await c.env.DB.prepare(
      `SELECT is_active FROM promotions WHERE id = ? LIMIT 1`,
    )
      .bind(id)
      .first<{ is_active: number }>();
    if (!row) return c.json({ ok: false, error: "Promotion not found" }, 404);
    const next = row.is_active === 1 ? 0 : 1;
    await c.env.DB.prepare(`UPDATE promotions SET is_active = ? WHERE id = ?`)
      .bind(next, id)
      .run();
    return c.json({ ok: true, data: { id, isActive: next === 1 } });
  },
);

// --- Customer Price Groups Management ---
adminNexusRoutes.get(
  "/price-groups",
  requireAdminScope(["SUPER_ADMIN", "MANAGER"]),
  async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT g.id, g.code, g.name, g.description, g.default_discount_pct, g.is_active,
              (SELECT COUNT(*) FROM user_price_group_members m WHERE m.price_group_id = g.id) AS member_count
       FROM customer_price_groups g
       ORDER BY g.name ASC`,
    ).all<any>();

    return c.json({
      ok: true,
      data: {
        items: results.map((g) => ({
          id: g.id,
          code: g.code,
          name: g.name,
          description: g.description,
          defaultDiscountPct: Number(g.default_discount_pct ?? 0),
          isActive: g.is_active === 1,
          memberCount: Number(g.member_count ?? 0),
        })),
      },
    });
  },
);

const priceGroupSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(240).default(""),
  defaultDiscountPct: z.coerce.number().min(0).max(50).default(0),
});

adminNexusRoutes.post(
  "/price-groups",
  requireAdminScope(["SUPER_ADMIN", "MANAGER"]),
  async (c) => {
    const auth = c.get("auth")!;
    const body = await c.req.json().catch(() => null);
    const parsed = priceGroupSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: "Invalid price group fields" }, 400);
    }

    const id = generateId("grp");
    const code = parsed.data.code.toUpperCase().replaceAll(/[^A-Z0-9_]/g, "_");
    await c.env.DB.prepare(
      `INSERT INTO customer_price_groups (id, code, name, description, default_discount_pct, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
    )
      .bind(
        id,
        code,
        parsed.data.name,
        parsed.data.description,
        parsed.data.defaultDiscountPct,
      )
      .run();

    await recordAuditLog(c.env.DB, {
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: "PRICE_GROUP_CREATED",
      entityType: "customer_price_group",
      entityId: id,
      after: { code, name: parsed.data.name },
      ipHash: await getClientIpHash(c.req.raw),
    });

    return c.json({ ok: true, data: { id, code } }, 201);
  },
);

adminNexusRoutes.post(
  "/customers/:id/price-group",
  requireAdminScope(["SUPER_ADMIN", "MANAGER"]),
  async (c) => {
    const auth = c.get("auth")!;
    const userId = c.req.param("id");
    const body = (await c.req.json().catch(() => ({}))) as {
      priceGroupId?: string | null;
    };

    if (!body?.priceGroupId) {
      await c.env.DB.prepare(
        `DELETE FROM user_price_group_members WHERE user_id = ?`,
      )
        .bind(userId)
        .run();
      return c.json({ ok: true, data: { userId, priceGroupId: null } });
    }

    await c.env.DB.prepare(
      `INSERT INTO user_price_group_members (user_id, price_group_id, assigned_by)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         price_group_id = excluded.price_group_id,
         assigned_by = excluded.assigned_by`,
    )
      .bind(userId, body.priceGroupId, auth.user.id)
      .run();

    await recordAuditLog(c.env.DB, {
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: "CUSTOMER_PRICE_GROUP_ASSIGNED",
      entityType: "user",
      entityId: userId,
      after: { priceGroupId: body.priceGroupId },
      ipHash: await getClientIpHash(c.req.raw),
    });

    return c.json({ ok: true, data: { userId, priceGroupId: body.priceGroupId } });
  },
);

// --- Returns & Damage Claims Management ---
adminNexusRoutes.get(
  "/returns",
  requireAdminScope(["SUPER_ADMIN", "MANAGER", "ORDER_STAFF"]),
  async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT r.id, r.order_id, o.order_number, r.user_id, r.reason, r.details,
              r.status, r.admin_notes, r.created_at
       FROM order_returns r
       INNER JOIN orders o ON o.id = r.order_id
       ORDER BY CASE r.status WHEN 'REQUESTED' THEN 0 ELSE 1 END ASC, r.created_at DESC
       LIMIT 60`,
    ).all<any>();

    return c.json({
      ok: true,
      data: {
        items: results.map((r) => ({
          id: r.id,
          orderId: r.order_id,
          orderNumber: r.order_number,
          reason: r.reason,
          details: r.details,
          status: r.status,
          adminNotes: r.admin_notes,
          createdAt: r.created_at,
        })),
      },
    });
  },
);

const returnDecisionSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "COMPLETED"]),
  adminNotes: z.string().trim().max(300).optional(),
});

adminNexusRoutes.patch(
  "/returns/:id",
  requireAdminScope(["SUPER_ADMIN", "MANAGER", "ORDER_STAFF"]),
  async (c) => {
    const auth = c.get("auth")!;
    const retId = c.req.param("id");
    const body = await c.req.json().catch(() => null);
    const parsed = returnDecisionSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: "Invalid return decision" }, 400);
    }

    const row = await c.env.DB.prepare(
      `SELECT r.id, r.user_id, r.order_id, o.order_number
       FROM order_returns r
       INNER JOIN orders o ON o.id = r.order_id
       WHERE r.id = ? LIMIT 1`,
    )
      .bind(retId)
      .first<{ id: string; user_id: string; order_id: string; order_number: string }>();
    if (!row) return c.json({ ok: false, error: "Return request not found" }, 404);

    await c.env.DB.prepare(
      `UPDATE order_returns
       SET status = ?, admin_notes = COALESCE(?, admin_notes),
           reviewed_by = ?, reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    )
      .bind(
        parsed.data.status,
        parsed.data.adminNotes || null,
        auth.user.id,
        retId,
      )
      .run();

    await createUserNotification(c.env.DB, {
      userId: row.user_id,
      title: `Return Update · ${row.order_number}`,
      body: `Your return request was marked ${parsed.data.status}${parsed.data.adminNotes ? `: ${parsed.data.adminNotes}` : "."}`,
      category: "ORDER",
      actionUrl: `/orders/${row.order_id}`,
    });

    await recordAuditLog(c.env.DB, {
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: "ORDER_RETURN_REVIEWED",
      entityType: "order_return",
      entityId: retId,
      after: parsed.data,
      ipHash: await getClientIpHash(c.req.raw),
    });

    return c.json({ ok: true, data: { id: retId, status: parsed.data.status } });
  },
);

// --- R2 Direct Media Upload Endpoint (Requires Cloudflare MEDIA_BUCKET R2 binding) ---
adminNexusRoutes.post(
  "/upload-image",
  requireAdminScope(["SUPER_ADMIN", "MANAGER", "INVENTORY_STAFF"]),
  async (c) => {
    if (!c.env.MEDIA_BUCKET) {
      return c.json(
        {
          ok: false,
          code: "R2_NOT_BOUND",
          error:
            "Cloudflare R2 bucket (MEDIA_BUCKET) is not configured yet. Create a free R2 bucket in Cloudflare Dashboard, bind it in wrangler.jsonc, or paste a direct HTTPS image URL.",
        },
        501,
      );
    }

    const body = (await c.req.json().catch(() => null)) as {
      filename?: string;
      mimeType?: string;
      base64Data?: string;
    } | null;

    if (!body?.base64Data || !body.mimeType) {
      return c.json({ ok: false, error: "Provide mimeType and base64Data" }, 400);
    }

    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!allowed.has(body.mimeType)) {
      return c.json(
        { ok: false, error: "Only JPEG, PNG, and WebP images are permitted." },
        400,
      );
    }

    const cleanB64 = body.base64Data.replace(/^data:image\/\w+;base64,/, "");
    const bytes = Uint8Array.from(atob(cleanB64), (ch) => ch.charCodeAt(0));
    if (bytes.byteLength > 3 * 1024 * 1024) {
      return c.json(
        { ok: false, error: "Image must be 3 MB or smaller." },
        400,
      );
    }

    const ext =
      body.mimeType === "image/png"
        ? "png"
        : body.mimeType === "image/webp"
          ? "webp"
          : "jpg";
    const safeName = (body.filename || "product")
      .toLowerCase()
      .replaceAll(/[^a-z0-9-_]/g, "-")
      .slice(0, 40);
    const key = `products/${Date.now()}-${safeName}.${ext}`;

    await c.env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: { contentType: body.mimeType },
    });

    return c.json(
      {
        ok: true,
        data: {
          key,
          imageUrl: `/media/${key}`,
        },
      },
      201,
    );
  },
);
