import {
  RAIS_BUSINESS_INFO,
  splitGstComponentsPaise,
  type CatalogPreviewItem,
  type OrderInvoiceData,
  type OrderReturnRequestItem,
  type PersonalizedStorefrontResponse,
  type PromotionCampaign,
  type UserNotificationItem,
} from "@rais/shared";
import { generateId } from "../lib/crypto";
import type { AuthContext } from "../types";
import {
  computeOrderBillLedger,
  deriveFallbackCustomerCode,
  getBillSettings,
  queryBillCrossSellItems,
} from "./billing";
import {
  queryCatalogItemsByIds,
  queryCatalogPreview,
  type ViewerPricingContext,
} from "./catalog";
import { checkDeliveryByPincode } from "./delivery";

interface PromotionRow {
  id: string;
  title: string;
  subtitle: string;
  badge_text: string;
  image_url: string | null;
  target_url: string;
  cta_label: string;
  terms_text: string;
  fulfilment_scope: "ALL" | "NATIONAL_PACKAGING" | "LOCAL_FROZEN";
  starts_at: string | null;
  ends_at: string | null;
  is_active: number;
}

export async function listActivePromotions(
  db: D1Database,
): Promise<PromotionCampaign[]> {
  try {
    const nowIso = new Date().toISOString();
    const { results } = await db
      .prepare(
        `SELECT id, title, subtitle, badge_text, image_url, target_url, cta_label,
                terms_text, fulfilment_scope, starts_at, ends_at, is_active
         FROM promotions
         WHERE is_active = 1
           AND (starts_at IS NULL OR starts_at <= ?)
           AND (ends_at IS NULL OR ends_at >= ?)
         ORDER BY sort_order ASC, created_at DESC
         LIMIT 8`,
      )
      .bind(nowIso, nowIso)
      .all<PromotionRow>();

    return results.map((r) => ({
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
    }));
  } catch {
    return [];
  }
}

export async function recordRecentlyViewed(
  db: D1Database,
  userId: string,
  productId: string,
): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO recently_viewed (user_id, product_id, viewed_at)
         VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
         ON CONFLICT(user_id, product_id) DO UPDATE SET
           viewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
      )
      .bind(userId, productId)
      .run();
  } catch {
    // Non-critical telemetry insert
  }
}

export async function getPersonalizedStorefront(
  db: D1Database,
  viewer: ViewerPricingContext,
  rawPincode?: string | null,
): Promise<PersonalizedStorefrontResponse> {
  const cleanPin =
    rawPincode && /^[1-9][0-9]{5}$/.test(rawPincode.trim())
      ? rawPincode.trim()
      : null;

  const deliveryCheck = cleanPin
    ? await checkDeliveryByPincode(db, cleanPin).catch(() => null)
    : null;

  const frozenEligible = deliveryCheck?.frozen.eligible ?? true;

  const [promotions, recentIdsRes, frequentIdsRes, popularNearYou, bulkDeals] =
    await Promise.all([
      listActivePromotions(db),
      viewer.userId
        ? db
            .prepare(
              `SELECT product_id FROM recently_viewed
               WHERE user_id = ?
               ORDER BY viewed_at DESC
               LIMIT 8`,
            )
            .bind(viewer.userId)
            .all<{ product_id: string }>()
            .catch(() => ({ results: [] as Array<{ product_id: string }> }))
        : Promise.resolve({ results: [] as Array<{ product_id: string }> }),
      viewer.userId
        ? db
            .prepare(
              `SELECT oi.product_id, SUM(oi.quantity) AS total_qty, MAX(o.created_at) AS last_ordered
               FROM order_items oi
               INNER JOIN orders o ON o.id = oi.order_id
               WHERE o.user_id = ? AND o.status != 'CANCELLED'
               GROUP BY oi.product_id
               ORDER BY last_ordered DESC, total_qty DESC
               LIMIT 8`,
            )
            .bind(viewer.userId)
            .all<{ product_id: string }>()
            .catch(() => ({ results: [] as Array<{ product_id: string }> }))
        : Promise.resolve({ results: [] as Array<{ product_id: string }> }),
      queryCatalogPreview(
        db,
        {
          fulfilment: frozenEligible ? "LOCAL_FROZEN" : "NATIONAL_PACKAGING",
          tag: "best_seller",
          limit: 6,
        },
        viewer,
      ),
      queryCatalogPreview(
        db,
        {
          tag: "offers",
          fulfilment: frozenEligible ? "ALL" : "NATIONAL_PACKAGING",
          limit: 6,
        },
        viewer,
      ),
    ]);

  const [recentlyViewed, frequentlyPurchased] = await Promise.all([
    recentIdsRes.results.length > 0
      ? queryCatalogItemsByIds(
          db,
          recentIdsRes.results.map((r) => r.product_id),
          viewer,
        )
      : Promise.resolve([] as CatalogPreviewItem[]),
    frequentIdsRes.results.length > 0
      ? queryCatalogItemsByIds(
          db,
          frequentIdsRes.results.map((r) => r.product_id),
          viewer,
        )
      : Promise.resolve([] as CatalogPreviewItem[]),
  ]);

  return {
    promotions,
    recentlyViewed,
    frequentlyPurchased,
    popularNearYou,
    bulkDeals,
  };
}

export async function createUserNotification(
  db: D1Database,
  params: {
    userId: string;
    title: string;
    body: string;
    category?: "ORDER" | "ACCOUNT" | "OFFER" | "SYSTEM";
    actionUrl?: string | null;
  },
): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO notifications (id, user_id, title, body, category, action_url, is_read)
         VALUES (?, ?, ?, ?, ?, ?, 0)`,
      )
      .bind(
        generateId("ntf"),
        params.userId,
        params.title,
        params.body,
        params.category ?? "ORDER",
        params.actionUrl ?? null,
      )
      .run();
  } catch {
    // Notification persistence is best-effort for mocks/legacy schemas
  }
}

export async function listUserNotifications(
  db: D1Database,
  userId: string,
): Promise<{ items: UserNotificationItem[]; unreadCount: number }> {
  try {
    const { results } = await db
      .prepare(
        `SELECT id, title, body, category, action_url, is_read, created_at
         FROM notifications
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 30`,
      )
      .bind(userId)
      .all<{
        id: string;
        title: string;
        body: string;
        category: "ORDER" | "ACCOUNT" | "OFFER" | "SYSTEM";
        action_url: string | null;
        is_read: number;
        created_at: string;
      }>();

    const items: UserNotificationItem[] = results.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      category: r.category,
      actionUrl: r.action_url,
      isRead: r.is_read === 1,
      createdAt: r.created_at,
    }));

    return {
      items,
      unreadCount: items.filter((n) => !n.isRead).length,
    };
  } catch {
    return { items: [], unreadCount: 0 };
  }
}

export async function markNotificationsRead(
  db: D1Database,
  userId: string,
  notificationId?: string,
): Promise<void> {
  try {
    if (notificationId) {
      await db
        .prepare(
          `UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`,
        )
        .bind(notificationId, userId)
        .run();
      return;
    }
    await db
      .prepare(`UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0`)
      .bind(userId)
      .run();
  } catch {
    // Safe fallback
  }
}

export async function buildOrderInvoice(
  db: D1Database,
  orderId: string,
  auth: AuthContext,
): Promise<OrderInvoiceData | null> {
  const orderRow = await db
    .prepare(
      `SELECT id, order_number, user_id, customer_tier, status, payment_method, payment_status,
              subtotal_paise, discount_paise, shipping_paise, total_paise,
              shipping_address_snapshot_json, created_at
       FROM orders
       WHERE id = ?
       LIMIT 1`,
    )
    .bind(orderId)
    .first<{
      id: string;
      order_number: string;
      user_id: string;
      customer_tier: "RETAIL" | "WHOLESALE";
      status: string;
      payment_method: string;
      payment_status: string;
      subtotal_paise: number;
      discount_paise: number;
      shipping_paise: number;
      total_paise: number;
      shipping_address_snapshot_json: string;
      created_at: string;
    }>();

  if (!orderRow) return null;
  if (!auth.isAdminActive && orderRow.user_id !== auth.user.id) {
    return null;
  }

  let addr: Record<string, string> = {};
  try {
    addr = JSON.parse(orderRow.shipping_address_snapshot_json) as Record<string, string>;
  } catch {
    addr = {};
  }

  const buyerState = (addr.state ?? RAIS_BUSINESS_INFO.state).trim();
  const isInterState =
    buyerState.toLowerCase() !== RAIS_BUSINESS_INFO.state.toLowerCase();

  const { results: itemRows } = await db
    .prepare(
      `SELECT oi.product_id, oi.sku_snapshot, oi.product_name_snapshot,
              COALESCE(oi.pack_size_snapshot, '') AS pack_size_snapshot,
              oi.unit_snapshot,
              oi.quantity, oi.unit_price_paise, oi.line_total_paise,
              COALESCE(p.hsn_code, '21069099') AS hsn_code,
              COALESCE(p.gst_rate_bps, 0) AS gst_rate_bps
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ?
       ORDER BY oi.created_at ASC`,
    )
    .bind(orderRow.id)
    .all<{
      product_id: string;
      sku_snapshot: string;
      product_name_snapshot: string;
      pack_size_snapshot: string;
      unit_snapshot: string;
      quantity: number;
      unit_price_paise: number;
      line_total_paise: number;
      hsn_code: string;
      gst_rate_bps: number;
    }>();

  const [billConfig, buyerMeta] = await Promise.all([
    getBillSettings(db),
    db
      .prepare(
        `SELECT u.customer_code, u.phone AS user_phone, cp.full_name,
                (SELECT business_name FROM business_applications ba
                 WHERE ba.user_id = u.id AND ba.status = 'APPROVED'
                 ORDER BY ba.created_at DESC LIMIT 1) AS business_name
         FROM users u
         LEFT JOIN customer_profiles cp ON cp.user_id = u.id
         WHERE u.id = ?
         LIMIT 1`,
      )
      .bind(orderRow.user_id)
      .first<{
        customer_code: string | null;
        user_phone: string | null;
        full_name: string | null;
        business_name: string | null;
      }>()
      .catch(() => null),
  ]);

  const [ledger, crossSellItems] = await Promise.all([
    computeOrderBillLedger(db, {
      userId: orderRow.user_id,
      orderId: orderRow.id,
      orderCreatedAt: orderRow.created_at,
      orderTotalPaise: orderRow.total_paise,
      orderStatus: orderRow.status ?? "CONFIRMED",
      paymentStatus: orderRow.payment_status,
      enableKhata: billConfig.showKhataPreviousDue,
    }),
    billConfig.showCrossSell
      ? queryBillCrossSellItems(
          db,
          itemRows.map((it) => it.product_id).filter(Boolean),
        )
      : Promise.resolve([]),
  ]);

  let taxableTotalPaise = 0;
  let cgstTotalPaise = 0;
  let sgstTotalPaise = 0;
  let igstTotalPaise = 0;

  const invoiceItems = itemRows.map((it) => {
    const gstBps = Number(it.gst_rate_bps ?? 0);
    const split = splitGstComponentsPaise({
      grossPaise: it.line_total_paise,
      gstRateBps: gstBps,
      isInterState,
    });
    taxableTotalPaise += split.taxablePaise;
    cgstTotalPaise += split.cgstPaise;
    sgstTotalPaise += split.sgstPaise;
    igstTotalPaise += split.igstPaise;

    return {
      sku: it.sku_snapshot,
      name: it.product_name_snapshot,
      hsnCode: it.hsn_code,
      qty: it.quantity,
      packSize: it.pack_size_snapshot || it.unit_snapshot,
      unit: it.unit_snapshot,
      ratePaise: it.unit_price_paise,
      gstRateBps: gstBps,
      taxablePaise: split.taxablePaise,
      cgstPaise: split.cgstPaise,
      sgstPaise: split.sgstPaise,
      igstPaise: split.igstPaise,
      lineTotalPaise: it.line_total_paise,
    };
  });

  const addressParts = [
    addr.line1,
    addr.line2,
    addr.landmark,
    addr.city,
    addr.district,
    buyerState,
  ].filter(Boolean);

  const billStatusStamp: OrderInvoiceData["billStatusStamp"] =
    orderRow.status === "CANCELLED"
      ? "CANCELLED"
      : orderRow.status === "REFUNDED" || orderRow.payment_status === "REFUNDED"
        ? "REFUNDED"
        : orderRow.payment_status === "PAID"
          ? "PAID"
          : "ISSUED";

  return {
    invoiceNumber: `INV-${orderRow.order_number}`,
    orderNumber: orderRow.order_number,
    issuedAt: orderRow.created_at,
    billType:
      orderRow.customer_tier === "WHOLESALE" ? "WHOLESALE BILL" : "RETAIL BILL",
    billStatusStamp,
    seller: {
      name: RAIS_BUSINESS_INFO.brandName,
      subtitle: billConfig.headerSubtitle,
      address: RAIS_BUSINESS_INFO.addressLine,
      phone: RAIS_BUSINESS_INFO.phone,
      secondaryPhone: billConfig.secondaryPhone,
      email: billConfig.contactEmail,
      websiteUrl: billConfig.websiteUrl,
      gstNumber: billConfig.gstNumber,
      upiId: billConfig.upiId,
      upiPayeeName: billConfig.upiPayeeName,
      state: RAIS_BUSINESS_INFO.state,
    },
    buyer: {
      name: addr.recipientName ?? buyerMeta?.full_name ?? auth.user.fullName,
      businessName: buyerMeta?.business_name ?? null,
      customerCode:
        buyerMeta?.customer_code ?? deriveFallbackCustomerCode(orderRow.user_id),
      phone: addr.phone ?? buyerMeta?.user_phone ?? auth.user.phone ?? "",
      addressLine: addressParts.join(", "),
      pincode: addr.pincode ?? RAIS_BUSINESS_INFO.pincode,
      state: buyerState,
      customerTier: orderRow.customer_tier,
      termsText: billConfig.defaultTermsText,
      payByDate: orderRow.created_at,
    },
    isInterState,
    items: invoiceItems,
    totals: {
      subtotalPaise: orderRow.subtotal_paise,
      discountPaise: orderRow.discount_paise,
      shippingPaise: orderRow.shipping_paise,
      taxableTotalPaise,
      cgstTotalPaise,
      sgstTotalPaise,
      igstTotalPaise,
      includedTaxTotalPaise: cgstTotalPaise + sgstTotalPaise + igstTotalPaise,
      grandTotalPaise: orderRow.total_paise,
    },
    ledger,
    crossSellItems,
    billConfig,
    paymentMethod: orderRow.payment_method,
    paymentStatus: orderRow.payment_status,
  };
}

export async function createOrderReturnRequest(
  db: D1Database,
  orderId: string,
  userId: string,
  reason: string,
  details?: string | null,
): Promise<OrderReturnRequestItem> {
  const order = await db
    .prepare(
      `SELECT id, order_number, user_id, status FROM orders WHERE id = ? AND user_id = ? LIMIT 1`,
    )
    .bind(orderId, userId)
    .first<{ id: string; order_number: string; user_id: string; status: string }>();

  if (!order) {
    throw new Error("Order not found.");
  }
  if (order.status === "CANCELLED") {
    throw new Error("Cancelled orders cannot be submitted for return.");
  }

  const returnId = generateId("ret");
  await db
    .prepare(
      `INSERT INTO order_returns (id, order_id, user_id, reason, details, status)
       VALUES (?, ?, ?, ?, ?, 'REQUESTED')`,
    )
    .bind(returnId, order.id, userId, reason, details ?? null)
    .run();

  return {
    id: returnId,
    orderId: order.id,
    orderNumber: order.order_number,
    reason,
    details: details ?? null,
    status: "REQUESTED",
    adminNotes: null,
    createdAt: new Date().toISOString(),
  };
}
