import { Hono } from "hono";
import { z } from "zod";
import { getClientIpHash, recordAuditLog } from "../lib/audit";
import { buildCsvDocument } from "../lib/csv";
import { createUserNotification } from "../services/nexus";
import { getOrderDetail } from "../services/orders";
import type { AppEnv } from "../types";

export const adminOrdersRoutes = new Hono<AppEnv>();

adminOrdersRoutes.get("/orders", async (c) => {
  const status = c.req.query("status");
  const paymentStatus = c.req.query("paymentStatus");
  const tier = c.req.query("tier");
  const q = c.req.query("q")?.trim() ?? "";

  const conditions: string[] = [];
  const bindings: (string | number)[] = [];

  if (status && status !== "ALL") {
    conditions.push("o.status = ?");
    bindings.push(status);
  }
  if (paymentStatus && paymentStatus !== "ALL") {
    conditions.push("o.payment_status = ?");
    bindings.push(paymentStatus);
  }
  if (tier === "RETAIL" || tier === "WHOLESALE") {
    conditions.push("o.customer_tier = ?");
    bindings.push(tier);
  }
  if (q) {
    const p = `%${q}%`;
    conditions.push(
      "(o.order_number LIKE ? OR COALESCE(cp.full_name, '') LIKE ? OR COALESCE(u.phone, '') LIKE ? OR COALESCE(u.email, '') LIKE ?)",
    );
    bindings.push(p, p, p, p);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const { results } = await c.env.DB.prepare(
    `SELECT
       o.id, o.order_number, o.user_id, o.customer_tier,
       o.status, o.payment_status, o.payment_method,
       o.subtotal_paise, o.discount_paise, o.shipping_paise, o.tax_paise, o.total_paise,
       o.coupon_code, o.created_at,
       cp.full_name AS customer_name, u.phone AS customer_phone, u.email AS customer_email,
       COALESCE(
         (SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = o.id),
         0
       ) AS item_count,
       (
         SELECT GROUP_CONCAT(DISTINCT f.fulfilment_type)
         FROM fulfilments f
         WHERE f.order_id = o.id
       ) AS fulfilment_types_csv
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     LEFT JOIN customer_profiles cp ON cp.user_id = u.id
     ${where}
     ORDER BY o.created_at DESC
     LIMIT 100`,
  )
    .bind(...bindings)
    .all<any>();

  return c.json({
    ok: true,
    data: {
      orders: results.map((o) => ({
        id: o.id,
        orderNumber: o.order_number,
        userId: o.user_id,
        customerName: o.customer_name ?? o.customer_email ?? o.customer_phone ?? "Customer",
        customerPhone: o.customer_phone,
        customerEmail: o.customer_email,
        customerTier: o.customer_tier,
        status: o.status,
        paymentStatus: o.payment_status,
        paymentMethod: o.payment_method,
        subtotalPaise: o.subtotal_paise,
        discountPaise: o.discount_paise,
        shippingPaise: o.shipping_paise,
        taxPaise: o.tax_paise,
        totalPaise: o.total_paise,
        couponCode: o.coupon_code,
        itemCount: Number(o.item_count ?? 0),
        fulfilmentTypes: o.fulfilment_types_csv
          ? String(o.fulfilment_types_csv).split(",")
          : [],
        createdAt: o.created_at,
      })),
    },
  });
});

adminOrdersRoutes.get("/orders/:id", async (c) => {
  const auth = c.get("auth")!;
  const id = c.req.param("id");
  const detail = await getOrderDetail(c.env.DB, id, auth);
  if (!detail) {
    return c.json({ ok: false, error: "Order not found" }, 404);
  }
  return c.json({ ok: true, data: detail });
});

const orderStatusSchema = z.object({
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "PARTIALLY_DISPATCHED",
    "COMPLETED",
    "CANCELLED",
    "REFUNDED",
  ]),
  notes: z.string().trim().max(300).optional(),
  restoreInventory: z.boolean().optional().default(true),
});

adminOrdersRoutes.patch("/orders/:id/status", async (c) => {
  const auth = c.get("auth")!;
  const orderId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = orderStatusSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid order status" }, 400);
  }

  const existing = await c.env.DB.prepare(
    `SELECT id, status, notes FROM orders WHERE id = ? LIMIT 1`,
  )
    .bind(orderId)
    .first<{ id: string; status: string; notes: string | null }>();

  if (!existing) {
    return c.json({ ok: false, error: "Order not found" }, 404);
  }

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE orders
       SET status = ?, notes = COALESCE(?, notes),
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    ).bind(parsed.data.status, parsed.data.notes ?? null, orderId),
  ];

  // Restore inventory when transitioning into CANCELLED or REFUNDED for the first time
  const isNewCancel =
    (parsed.data.status === "CANCELLED" || parsed.data.status === "REFUNDED") &&
    existing.status !== "CANCELLED" &&
    existing.status !== "REFUNDED";

  if (isNewCancel && parsed.data.restoreInventory) {
    const { results: items } = await c.env.DB.prepare(
      `SELECT product_id, quantity FROM order_items WHERE order_id = ?`,
    )
      .bind(orderId)
      .all<{ product_id: string; quantity: number }>();

    for (const item of items) {
      stmts.push(
        c.env.DB.prepare(
          `UPDATE inventory SET stock_qty = stock_qty + ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE product_id = ?`,
        ).bind(item.quantity, item.product_id),
      );
    }
  }

  await c.env.DB.batch(stmts);

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "ORDER_STATUS_UPDATED",
    entityType: "order",
    entityId: orderId,
    before: { status: existing.status },
    after: { status: parsed.data.status, notes: parsed.data.notes ?? null },
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({ ok: true, data: { id: orderId, status: parsed.data.status } });
});

const adminPaymentSchema = z.object({
  paymentStatus: z.enum([
    "PENDING",
    "AWAITING_CONFIRMATION",
    "PAID",
    "FAILED",
    "REFUNDED",
    "PARTIALLY_REFUNDED",
  ]),
  referenceNote: z.string().trim().max(240).optional(),
});

adminOrdersRoutes.patch("/orders/:id/payment", async (c) => {
  const auth = c.get("auth")!;
  const orderId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = adminPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid payment status" }, 400);
  }

  const existing = await c.env.DB.prepare(
    `SELECT id, payment_status FROM orders WHERE id = ? LIMIT 1`,
  )
    .bind(orderId)
    .first<{ id: string; payment_status: string }>();

  if (!existing) {
    return c.json({ ok: false, error: "Order not found" }, 404);
  }

  const payRowStatus =
    parsed.data.paymentStatus === "PAID"
      ? "CAPTURED"
      : parsed.data.paymentStatus === "REFUNDED" ||
          parsed.data.paymentStatus === "PARTIALLY_REFUNDED"
        ? "REFUNDED"
        : parsed.data.paymentStatus === "FAILED"
          ? "FAILED"
          : "INITIATED";

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE orders SET payment_status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    ).bind(parsed.data.paymentStatus, orderId),
    c.env.DB.prepare(
      `UPDATE payments
       SET status = ?,
           raw_payload_json = COALESCE(?, raw_payload_json),
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE order_id = ?`,
    ).bind(
      payRowStatus,
      parsed.data.referenceNote
        ? JSON.stringify({
            adminRecordedBy: auth.user.id,
            note: parsed.data.referenceNote,
          })
        : null,
      orderId,
    ),
  ]);

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "ADMIN_PAYMENT_UPDATED",
    entityType: "order",
    entityId: orderId,
    before: { paymentStatus: existing.payment_status },
    after: parsed.data,
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({
    ok: true,
    data: { id: orderId, paymentStatus: parsed.data.paymentStatus },
  });
});

const packagingFulfilmentSchema = z.object({
  status: z.enum([
    "PENDING",
    "PACKED",
    "DISPATCHED",
    "IN_TRANSIT",
    "DELIVERED",
    "CANCELLED",
  ]),
  courierName: z.string().trim().max(100).optional(),
  awbNumber: z.string().trim().max(100).optional(),
  trackingUrl: z.string().trim().max(300).optional(),
});

adminOrdersRoutes.patch("/fulfilments/:id/packaging", async (c) => {
  const auth = c.get("auth")!;
  const fulId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = packagingFulfilmentSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid packaging shipment update" }, 400);
  }

  const ful = await c.env.DB.prepare(
    `SELECT id, order_id, fulfilment_type FROM fulfilments WHERE id = ? LIMIT 1`,
  )
    .bind(fulId)
    .first<{ id: string; order_id: string; fulfilment_type: string }>();

  if (!ful || ful.fulfilment_type !== "NATIONAL_PACKAGING") {
    return c.json({ ok: false, error: "Packaging fulfilment not found" }, 404);
  }

  const shipStatus =
    parsed.data.status === "PACKED"
      ? "LABEL_CREATED"
      : parsed.data.status === "DISPATCHED"
        ? "DISPATCHED"
        : parsed.data.status === "IN_TRANSIT"
          ? "IN_TRANSIT"
          : parsed.data.status === "DELIVERED"
            ? "DELIVERED"
            : "PENDING";

  const nowIso = new Date().toISOString();

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE fulfilments SET status = ?, updated_at = ? WHERE id = ?`,
    ).bind(parsed.data.status, nowIso, fulId),
    c.env.DB.prepare(
      `UPDATE shipments
       SET courier_name = COALESCE(?, courier_name),
           awb_number = COALESCE(?, awb_number),
           tracking_url = COALESCE(?, tracking_url),
           status = ?,
           dispatched_at = CASE WHEN ? IN ('DISPATCHED','IN_TRANSIT') AND dispatched_at IS NULL THEN ? ELSE dispatched_at END,
           delivered_at = CASE WHEN ? = 'DELIVERED' THEN ? ELSE delivered_at END,
           updated_at = ?
       WHERE fulfilment_id = ?`,
    ).bind(
      parsed.data.courierName || null,
      parsed.data.awbNumber || null,
      parsed.data.trackingUrl || null,
      shipStatus,
      parsed.data.status,
      nowIso,
      parsed.data.status,
      nowIso,
      nowIso,
      fulId,
    ),
  ]);

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "PACKAGING_SHIPMENT_UPDATED",
    entityType: "fulfilment",
    entityId: fulId,
    after: parsed.data,
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({ ok: true, data: { id: fulId, status: parsed.data.status } });
});

const frozenFulfilmentSchema = z.object({
  status: z.enum([
    "PENDING",
    "PACKED",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
  ]),
  deliverySlot: z.string().trim().max(100).optional(),
  driverName: z.string().trim().max(80).optional(),
  driverPhone: z.string().trim().max(20).optional(),
});

adminOrdersRoutes.patch("/fulfilments/:id/frozen", async (c) => {
  const auth = c.get("auth")!;
  const fulId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = frozenFulfilmentSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid local frozen delivery update" }, 400);
  }

  const ful = await c.env.DB.prepare(
    `SELECT id, order_id, fulfilment_type FROM fulfilments WHERE id = ? LIMIT 1`,
  )
    .bind(fulId)
    .first<{ id: string; order_id: string; fulfilment_type: string }>();

  if (!ful || ful.fulfilment_type !== "LOCAL_FROZEN") {
    return c.json({ ok: false, error: "Local frozen fulfilment not found" }, 404);
  }

  const localStatus =
    parsed.data.status === "PACKED"
      ? "ASSIGNED"
      : parsed.data.status === "OUT_FOR_DELIVERY"
        ? "OUT_FOR_DELIVERY"
        : parsed.data.status === "DELIVERED"
          ? "DELIVERED"
          : parsed.data.status === "CANCELLED"
            ? "FAILED"
            : "PENDING";

  const nowIso = new Date().toISOString();

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE fulfilments SET status = ?, updated_at = ? WHERE id = ?`,
    ).bind(parsed.data.status, nowIso, fulId),
    c.env.DB.prepare(
      `UPDATE local_deliveries
       SET delivery_slot = COALESCE(?, delivery_slot),
           driver_name = COALESCE(?, driver_name),
           driver_phone = COALESCE(?, driver_phone),
           status = ?,
           dispatched_at = CASE WHEN ? = 'OUT_FOR_DELIVERY' AND dispatched_at IS NULL THEN ? ELSE dispatched_at END,
           delivered_at = CASE WHEN ? = 'DELIVERED' THEN ? ELSE delivered_at END,
           updated_at = ?
       WHERE fulfilment_id = ?`,
    ).bind(
      parsed.data.deliverySlot || null,
      parsed.data.driverName || null,
      parsed.data.driverPhone || null,
      localStatus,
      parsed.data.status,
      nowIso,
      parsed.data.status,
      nowIso,
      nowIso,
      fulId,
    ),
  ]);

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "FROZEN_DELIVERY_UPDATED",
    entityType: "fulfilment",
    entityId: fulId,
    after: parsed.data,
    ipHash: await getClientIpHash(c.req.raw),
  });

  try {
    const orderInfo = await c.env.DB.prepare(
      `SELECT user_id, order_number FROM orders WHERE id = ? LIMIT 1`,
    )
      .bind(ful.order_id)
      .first<{ user_id: string; order_number: string }>();
    if (orderInfo?.user_id) {
      await createUserNotification(c.env.DB, {
        userId: orderInfo.user_id,
        title: `Cold-Chain Dispatch · ${orderInfo.order_number}`,
        body: `Frozen delivery update: ${parsed.data.status}${parsed.data.deliverySlot ? ` (Slot: ${parsed.data.deliverySlot})` : ""}.`,
        category: "ORDER",
        actionUrl: `/orders/${ful.order_id}`,
      });
    }
  } catch {
    // Non-blocking notification
  }

  return c.json({ ok: true, data: { id: fulId, status: parsed.data.status } });
});

adminOrdersRoutes.get("/reports/orders.csv", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT o.order_number, o.created_at, cp.full_name, u.phone, u.email,
            o.customer_tier, o.status, o.payment_status, o.payment_method,
            o.subtotal_paise, o.discount_paise, o.shipping_paise, o.total_paise,
            o.coupon_code, o.shipping_address_snapshot_json,
            GROUP_CONCAT(DISTINCT f.fulfilment_type) AS fulfilments_csv
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     LEFT JOIN customer_profiles cp ON cp.user_id = u.id
     LEFT JOIN fulfilments f ON f.order_id = o.id
     GROUP BY o.id
     ORDER BY o.created_at DESC`,
  ).all<any>();

  const csv = buildCsvDocument(
    [
      "order_number",
      "created_at",
      "customer_name",
      "phone",
      "email",
      "customer_tier",
      "status",
      "payment_status",
      "payment_method",
      "fulfilment_groups",
      "subtotal_inr",
      "discount_inr",
      "shipping_inr",
      "total_inr",
      "coupon_code",
      "pincode",
    ],
    results.map((r) => {
      let pincode = "";
      try {
        pincode = JSON.parse(r.shipping_address_snapshot_json)?.pincode ?? "";
      } catch {
        pincode = "";
      }
      return [
        r.order_number,
        r.created_at,
        r.full_name ?? "",
        r.phone ?? "",
        r.email ?? "",
        r.customer_tier,
        r.status,
        r.payment_status,
        r.payment_method,
        r.fulfilments_csv ?? "",
        (r.subtotal_paise / 100).toFixed(2),
        (r.discount_paise / 100).toFixed(2),
        (r.shipping_paise / 100).toFixed(2),
        (r.total_paise / 100).toFixed(2),
        r.coupon_code ?? "",
        pincode,
      ];
    }),
  );

  c.header("Content-Type", "text/csv; charset=utf-8");
  c.header(
    "Content-Disposition",
    'attachment; filename="rais-orders-report.csv"',
  );
  return c.body(csv);
});
