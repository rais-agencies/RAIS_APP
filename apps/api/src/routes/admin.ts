import { Hono } from "hono";
import { z } from "zod";
import type { AdminDashboardSummary } from "@rais/shared";
import { getClientIpHash, recordAuditLog } from "../lib/audit";
import { mapWholesaleRow, requireAdmin } from "../middleware/auth";
import { createUserNotification } from "../services/nexus";
import type { AppEnv } from "../types";
import { adminBillingRoutes } from "./adminBilling";
import { adminCatalogRoutes } from "./adminCatalog";
import { adminNexusRoutes } from "./adminNexus";
import { adminOrdersRoutes } from "./adminOrders";
import { adminSettingsRoutes } from "./adminSettings";

export const adminRoutes = new Hono<AppEnv>();

adminRoutes.use("*", requireAdmin);

// Dashboard KPIs & Low-stock Alerts
adminRoutes.get("/dashboard", async (c) => {
  const [orderAgg, fulAgg, pendingWholesale, activeProd, lowStockCountRes, lowStockRes] =
    await Promise.all([
      c.env.DB.prepare(
        `SELECT
           COUNT(*) AS total_orders,
           COALESCE(SUM(CASE WHEN status NOT IN ('CANCELLED','REFUNDED') THEN total_paise ELSE 0 END), 0) AS total_sales_paise,
           SUM(CASE WHEN customer_tier = 'RETAIL' THEN 1 ELSE 0 END) AS retail_orders,
           SUM(CASE WHEN customer_tier = 'WHOLESALE' THEN 1 ELSE 0 END) AS wholesale_orders,
           SUM(CASE WHEN status IN ('PENDING','CONFIRMED','PROCESSING') THEN 1 ELSE 0 END) AS pending_orders
         FROM orders`,
      ).first<any>(),
      c.env.DB.prepare(
        `SELECT
           SUM(CASE WHEN fulfilment_type = 'NATIONAL_PACKAGING' THEN 1 ELSE 0 END) AS packaging_orders,
           SUM(CASE WHEN fulfilment_type = 'LOCAL_FROZEN' THEN 1 ELSE 0 END) AS frozen_orders
         FROM fulfilments`,
      ).first<any>(),
      c.env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM business_applications WHERE status = 'PENDING'`,
      ).first<{ cnt: number }>(),
      c.env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM products WHERE is_active = 1 AND is_sample_placeholder = 0`,
      ).first<{ cnt: number }>(),
      c.env.DB.prepare(
        `SELECT COUNT(*) AS cnt
         FROM products p
         LEFT JOIN inventory inv ON inv.product_id = p.id
         WHERE p.is_active = 1
           AND p.is_sample_placeholder = 0
           AND COALESCE(inv.stock_qty - COALESCE(inv.reserved_qty, 0), 0) <= COALESCE(inv.low_stock_threshold, 10)`,
      ).first<{ cnt: number }>(),
      c.env.DB.prepare(
        `SELECT p.id, p.sku, p.name,
                COALESCE(inv.stock_qty, 0) AS stock_qty,
                COALESCE(inv.reserved_qty, 0) AS reserved_qty,
                COALESCE(inv.low_stock_threshold, 10) AS low_stock_threshold
         FROM products p
         LEFT JOIN inventory inv ON inv.product_id = p.id
         WHERE p.is_active = 1
           AND p.is_sample_placeholder = 0
           AND COALESCE(inv.stock_qty - COALESCE(inv.reserved_qty, 0), 0) <= COALESCE(inv.low_stock_threshold, 10)
         ORDER BY COALESCE(inv.stock_qty - COALESCE(inv.reserved_qty, 0), 0) ASC, p.name ASC
         LIMIT 20`,
      ).all<any>(),
    ]);

  const summary: AdminDashboardSummary = {
    totalOrders: Number(orderAgg?.total_orders ?? 0),
    totalSalesPaise: Number(orderAgg?.total_sales_paise ?? 0),
    retailOrders: Number(orderAgg?.retail_orders ?? 0),
    wholesaleOrders: Number(orderAgg?.wholesale_orders ?? 0),
    packagingOrders: Number(fulAgg?.packaging_orders ?? 0),
    frozenOrders: Number(fulAgg?.frozen_orders ?? 0),
    pendingOrders: Number(orderAgg?.pending_orders ?? 0),
    lowStockProductsCount:
      lowStockCountRes?.cnt !== undefined
        ? Number(lowStockCountRes.cnt)
        : lowStockRes.results.length,
    pendingWholesaleCount: Number(pendingWholesale?.cnt ?? 0),
    activeProductsCount: Number(activeProd?.cnt ?? 0),
    lowStockItems: lowStockRes.results.map((r) => ({
      id: r.id,
      sku: r.sku,
      name: r.name,
      stockQty: Number(r.stock_qty),
      reservedQty: Number(r.reserved_qty),
      lowStockThreshold: Number(r.low_stock_threshold),
    })),
  };

  return c.json({ ok: true, data: summary });
});

// Stage 3 Wholesale Applications Queue
adminRoutes.get("/wholesale/applications", async (c) => {
  const statusFilter = c.req.query("status");
  const validStatuses = new Set([
    "PENDING",
    "APPROVED",
    "REJECTED",
    "SUSPENDED",
  ]);

  const where =
    statusFilter && validStatuses.has(statusFilter)
      ? "WHERE ba.status = ?"
      : "";
  const bindings =
    statusFilter && validStatuses.has(statusFilter) ? [statusFilter] : [];

  const { results } = await c.env.DB.prepare(
    `SELECT ba.id, ba.user_id, ba.business_name, ba.contact_person, ba.mobile,
            ba.email, ba.business_type, ba.business_address, ba.pincode,
            ba.gst_number, ba.verification_notes, ba.status,
            ba.rejection_reason, ba.reviewed_at, ba.created_at, ba.updated_at,
            u.email AS applicant_email, u.phone AS applicant_phone,
            cp.full_name AS applicant_name
     FROM business_applications ba
     INNER JOIN users u ON u.id = ba.user_id
     LEFT JOIN customer_profiles cp ON cp.user_id = u.id
     ${where}
     ORDER BY CASE ba.status WHEN 'PENDING' THEN 0 ELSE 1 END ASC, ba.created_at DESC`,
  )
    .bind(...bindings)
    .all<any>();

  const applications = results.map((row) => ({
    ...mapWholesaleRow(row),
    applicantEmail: row.applicant_email,
    applicantPhone: row.applicant_phone,
    applicantName: row.applicant_name,
  }));

  return c.json({ ok: true, data: { applications } });
});

const decisionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "SUSPEND"]),
  reason: z.string().trim().max(300).optional(),
});

adminRoutes.post("/wholesale/applications/:id/decision", async (c) => {
  const auth = c.get("auth")!;
  const appId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = decisionSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      { ok: false, error: "Invalid decision action (APPROVE, REJECT, or SUSPEND)" },
      400,
    );
  }

  const existing = await c.env.DB.prepare(
    `SELECT id, user_id, business_name, status FROM business_applications WHERE id = ? LIMIT 1`,
  )
    .bind(appId)
    .first<{
      id: string;
      user_id: string;
      business_name: string;
      status: string;
    }>();

  if (!existing) {
    return c.json({ ok: false, error: "Wholesale application not found" }, 404);
  }

  const nextStatus =
    parsed.data.action === "APPROVE"
      ? "APPROVED"
      : parsed.data.action === "REJECT"
        ? "REJECTED"
        : "SUSPENDED";
  const nextAccountType =
    parsed.data.action === "APPROVE" ? "WHOLESALE" : "RETAIL";
  const reason = parsed.data.reason?.trim() || null;
  const nowIso = new Date().toISOString();
  const ipHash = await getClientIpHash(c.req.raw);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE business_applications
       SET status = ?,
           reviewed_by = ?,
           reviewed_at = ?,
           rejection_reason = ?,
           updated_at = ?
       WHERE id = ?`,
    ).bind(nextStatus, auth.user.id, nowIso, reason, nowIso, appId),
    c.env.DB.prepare(
      `UPDATE users
       SET account_type = ?,
           updated_at = ?
       WHERE id = ?`,
    ).bind(nextAccountType, nowIso, existing.user_id),
  ]);

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: `WHOLESALE_${nextStatus}`,
    entityType: "business_application",
    entityId: appId,
    before: { status: existing.status },
    after: {
      status: nextStatus,
      accountType: nextAccountType,
      userId: existing.user_id,
      reason,
    },
    ipHash,
  });

  await createUserNotification(c.env.DB, {
    userId: existing.user_id,
    title:
      nextStatus === "APPROVED"
        ? "Wholesale Business Account Approved"
        : `Wholesale Application ${nextStatus}`,
    body:
      nextStatus === "APPROVED"
        ? `Your business "${existing.business_name}" now has access to confidential wholesale B2B pricing across RAIS Agencies.`
        : reason || `Your wholesale application for "${existing.business_name}" is now marked ${nextStatus}.`,
    category: "ACCOUNT",
    actionUrl: "/wholesale",
  });

  return c.json({
    ok: true,
    data: {
      applicationId: appId,
      userId: existing.user_id,
      status: nextStatus,
      accountType: nextAccountType,
    },
  });
});

adminRoutes.get("/audit-logs", async (c) => {
  const limit = Math.min(Math.max(Number(c.req.query("limit") ?? "40"), 1), 200);
  const { results } = await c.env.DB.prepare(
    `SELECT id, actor_user_id, actor_role, action, entity_type, entity_id,
            before_json, after_json, created_at
     FROM audit_logs
     ORDER BY created_at DESC
     LIMIT ?`,
  )
    .bind(limit)
    .all();

  return c.json({ ok: true, data: { logs: results } });
});

// Stage 5 Domain Sub-routers
adminRoutes.route("/", adminCatalogRoutes);
adminRoutes.route("/", adminOrdersRoutes);
adminRoutes.route("/", adminSettingsRoutes);
adminRoutes.route("/", adminNexusRoutes);
adminRoutes.route("/", adminBillingRoutes);
