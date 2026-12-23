import {
  calculateHaversineDistanceKm,
  type OrderDetail,
  type OrderFulfilmentView,
  type OrderItemView,
  type OrderSummary,
  type PaymentMethod,
} from "@rais/shared";
import { recordAuditLog } from "../lib/audit";
import { generateId } from "../lib/crypto";
import type { AuthContext } from "../types";
import { createUserNotification } from "./nexus";
import {
  evaluateCartSummary,
  resolveActiveCart,
  resolveUnitPriceForViewer,
  validateAndCalculateCoupon,
} from "./cart";
import { getDeliverySettings } from "./delivery";

export interface CheckoutAddressInput {
  addressId?: string;
  inlineAddress?: {
    label?: string;
    recipientName: string;
    phone: string;
    line1: string;
    line2?: string;
    landmark?: string;
    city: string;
    district: string;
    state: string;
    pincode: string;
  };
}

interface AddressRecord {
  label: string;
  recipientName: string;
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
}

function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = crypto.randomUUID().slice(0, 6).toUpperCase();
  return `RAIS-${y}${m}${d}-${rand}`;
}

export async function createOrderFromCart(
  db: D1Database,
  params: {
    auth: AuthContext;
    addressInput: CheckoutAddressInput;
    paymentMethod: "COD" | "MANUAL_TEST";
    couponCode?: string;
    notes?: string;
    checkoutPackagingOnly: boolean;
    idempotencyKey: string;
    ipHash: string | null;
  },
): Promise<{ order: OrderDetail; deduplicated: boolean }> {
  const { auth } = params;

  // 1. Idempotency check (prevents duplicate order submission)
  const existingOrder = await db
    .prepare(
      `SELECT id FROM orders WHERE user_id = ? AND idempotency_key = ? LIMIT 1`,
    )
    .bind(auth.user.id, params.idempotencyKey)
    .first<{ id: string }>();

  if (existingOrder) {
    const detail = await getOrderDetail(db, existingOrder.id, auth);
    if (detail) {
      return { order: detail, deduplicated: true };
    }
  }

  // 2. Resolve destination address & coordinates
  let resolvedAddress: AddressRecord | null = null;
  if (params.addressInput.addressId) {
    const addrRow = await db
      .prepare(
        `SELECT label, recipient_name, phone, line1, line2, landmark,
                city, district, state, pincode, latitude, longitude
         FROM addresses
         WHERE id = ? AND user_id = ?
         LIMIT 1`,
      )
      .bind(params.addressInput.addressId, auth.user.id)
      .first<{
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
      }>();

    if (!addrRow) {
      throw new Error("Selected delivery address not found.");
    }
    resolvedAddress = {
      label: addrRow.label,
      recipientName: addrRow.recipient_name,
      phone: addrRow.phone,
      line1: addrRow.line1,
      line2: addrRow.line2,
      landmark: addrRow.landmark,
      city: addrRow.city,
      district: addrRow.district,
      state: addrRow.state,
      pincode: addrRow.pincode,
      latitude: addrRow.latitude,
      longitude: addrRow.longitude,
    };
  } else if (params.addressInput.inlineAddress) {
    const a = params.addressInput.inlineAddress;
    resolvedAddress = {
      label: a.label?.trim() || "Checkout",
      recipientName: a.recipientName.trim(),
      phone: a.phone.trim(),
      line1: a.line1.trim(),
      line2: a.line2?.trim() || null,
      landmark: a.landmark?.trim() || null,
      city: a.city.trim(),
      district: a.district.trim(),
      state: a.state.trim(),
      pincode: a.pincode.trim(),
      latitude: null,
      longitude: null,
    };
  } else {
    throw new Error("A delivery address is required to place an order.");
  }

  // Fallback to pincode_directory coordinates when address lacks exact GPS lat/lng
  if (resolvedAddress.latitude === null || resolvedAddress.longitude === null) {
    const pinRow = await db
      .prepare(
        `SELECT latitude, longitude FROM pincode_directory WHERE pincode = ? LIMIT 1`,
      )
      .bind(resolvedAddress.pincode)
      .first<{ latitude: number; longitude: number }>();
    if (pinRow) {
      resolvedAddress.latitude = pinRow.latitude;
      resolvedAddress.longitude = pinRow.longitude;
    }
  }

  const overrideCoords =
    resolvedAddress.latitude !== null && resolvedAddress.longitude !== null
      ? {
          latitude: resolvedAddress.latitude,
          longitude: resolvedAddress.longitude,
        }
      : null;

  // 3. Resolve active cart & evaluate server-side prices, stock, and delivery rules
  const { cartId } = await resolveActiveCart(db, auth, null, false);
  if (!cartId) {
    throw new Error("Your cart is empty.");
  }

  const viewer = {
    wholesaleApproved: auth.user.wholesaleApproved,
    userId: auth.user.id,
  };

  let effectiveCouponCode = params.couponCode?.trim() || "";
  if (!effectiveCouponCode) {
    const cartMeta = await db
      .prepare(`SELECT coupon_code FROM carts WHERE id = ? LIMIT 1`)
      .bind(cartId)
      .first<{ coupon_code: string | null }>()
      .catch(() => null);
    effectiveCouponCode = cartMeta?.coupon_code?.trim() || "";
  }

  const summary = await evaluateCartSummary(db, {
    cartId,
    pincode: resolvedAddress.pincode,
    couponCode: effectiveCouponCode || undefined,
    viewer,
    overrideCoords,
    packagingOnly: params.checkoutPackagingOnly,
  });

  const pkgItems = summary.packagingGroup.items;
  const frzItems = params.checkoutPackagingOnly ? [] : summary.frozenGroup.items;
  const checkoutItems = [...pkgItems, ...frzItems];

  if (checkoutItems.length === 0) {
    throw new Error(
      params.checkoutPackagingOnly
        ? "No nationwide packaging items found in your cart."
        : "Your cart has no eligible priced/in-stock items.",
    );
  }

  if (pkgItems.length > 0 && !summary.packagingGroup.eligible) {
    throw new Error(summary.packagingGroup.eligibilityMessage);
  }

  if (frzItems.length > 0 && !summary.frozenGroup.eligible) {
    throw new Error(summary.frozenGroup.eligibilityMessage);
  }

  // Verify COD availability when COD selected for packaging
  if (
    params.paymentMethod === "COD" &&
    pkgItems.length > 0 &&
    summary.deliveryCheck &&
    !summary.deliveryCheck.packaging.codAvailable
  ) {
    throw new Error(
      `Cash on delivery is unavailable for PIN ${resolvedAddress.pincode}. Select another payment method.`,
    );
  }

  // Re-verify stock & compute subtotal strictly for the checked-out slice
  const subtotalPaise = checkoutItems.reduce(
    (sum, item) => sum + item.lineTotalPaise,
    0,
  );
  const packagingShippingPaise =
    pkgItems.length > 0 ? summary.packagingGroup.deliveryChargePaise : 0;
  const frozenDeliveryPaise =
    frzItems.length > 0 ? summary.frozenGroup.deliveryChargePaise : 0;
  const shippingPaise = packagingShippingPaise + frozenDeliveryPaise;

  const customerTier: "RETAIL" | "WHOLESALE" = auth.user.wholesaleApproved
    ? "WHOLESALE"
    : "RETAIL";

  let couponId: string | null = null;
  let couponCodeApplied: string | null = null;
  let discountPaise = 0;

  if (effectiveCouponCode) {
    const couponCheck = await validateAndCalculateCoupon(
      db,
      effectiveCouponCode,
      subtotalPaise,
      customerTier,
    );
    if (couponCheck.error) {
      throw new Error(couponCheck.error);
    }
    if (couponCheck.applied && couponCheck.couponId) {
      couponId = couponCheck.couponId;
      couponCodeApplied = couponCheck.applied.code;
      discountPaise = couponCheck.applied.discountPaise;
    }
  }

  const taxPaise = 0;
  const totalPaise = Math.max(0, subtotalPaise - discountPaise + shippingPaise + taxPaise);

  const orderId = generateId("ord");
  const orderNumber = generateOrderNumber();
  const paymentStatus =
    params.paymentMethod === "COD" ? "PENDING" : "AWAITING_CONFIRMATION";
  const settings = await getDeliverySettings(db);

  const addressSnapshotJson = JSON.stringify({
    label: resolvedAddress.label,
    recipientName: resolvedAddress.recipientName,
    phone: resolvedAddress.phone,
    line1: resolvedAddress.line1,
    line2: resolvedAddress.line2,
    landmark: resolvedAddress.landmark,
    city: resolvedAddress.city,
    district: resolvedAddress.district,
    state: resolvedAddress.state,
    pincode: resolvedAddress.pincode,
  });

  const stmts: D1PreparedStatement[] = [];

  // Atomic stock deduction guarded by CHECK (stock_qty >= 0) & available check
  for (const item of checkoutItems) {
    if (item.availableStock < item.quantity) {
      throw new Error(
        `Insufficient stock for ${item.name} (available: ${item.availableStock}).`,
      );
    }
    stmts.push(
      db
        .prepare(
          `UPDATE inventory
           SET stock_qty = stock_qty - ?,
               updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE product_id = ? AND (stock_qty - reserved_qty) >= ?`,
        )
        .bind(item.quantity, item.productId, item.quantity),
    );
  }

  stmts.push(
    db
      .prepare(
        `INSERT INTO orders (
          id, order_number, idempotency_key, user_id, customer_tier,
          status, payment_status, payment_method,
          subtotal_paise, discount_paise, shipping_paise, tax_paise, total_paise,
          coupon_code, shipping_address_snapshot_json, notes
        ) VALUES (?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        orderId,
        orderNumber,
        params.idempotencyKey,
        auth.user.id,
        customerTier,
        paymentStatus,
        params.paymentMethod,
        subtotalPaise,
        discountPaise,
        shippingPaise,
        taxPaise,
        totalPaise,
        couponCodeApplied,
        addressSnapshotJson,
        params.notes?.trim() || null,
      ),
  );

  // Order items with historical snapshots
  for (const item of checkoutItems) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO order_items (
            id, order_id, product_id, fulfilment_type,
            product_name_snapshot, sku_snapshot, pack_size_snapshot, unit_snapshot,
            quantity, unit_price_paise, discount_paise, line_total_paise
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        )
        .bind(
          generateId("oi"),
          orderId,
          item.productId,
          item.fulfilmentType,
          item.name,
          item.sku,
          item.packSize,
          item.unit,
          item.quantity,
          item.unitPricePaise,
          item.lineTotalPaise,
        ),
    );
  }

  // Separate Fulfilment Groups (Packaging Shipment + Local Frozen Delivery)
  if (pkgItems.length > 0) {
    const pkgFulfilId = generateId("ful");
    stmts.push(
      db
        .prepare(
          `INSERT INTO fulfilments (
            id, order_id, fulfilment_type, status, delivery_charge_paise, estimated_delivery_text
          ) VALUES (?, ?, 'NATIONAL_PACKAGING', 'PENDING', ?, ?)`,
        )
        .bind(
          pkgFulfilId,
          orderId,
          packagingShippingPaise,
          summary.packagingGroup.estimatedDeliveryText,
        ),
    );
    stmts.push(
      db
        .prepare(
          `INSERT INTO shipments (id, fulfilment_id, weight_grams, status)
           VALUES (?, ?, ?, 'PENDING')`,
        )
        .bind(
          generateId("shp"),
          pkgFulfilId,
          summary.packagingGroup.totalWeightGrams,
        ),
    );
  }

  if (frzItems.length > 0 && overrideCoords) {
    const frzFulfilId = generateId("ful");
    const distKm = calculateHaversineDistanceKm(
      { latitude: settings.origin_lat, longitude: settings.origin_lng },
      overrideCoords,
    );
    stmts.push(
      db
        .prepare(
          `INSERT INTO fulfilments (
            id, order_id, fulfilment_type, status, delivery_charge_paise, estimated_delivery_text
          ) VALUES (?, ?, 'LOCAL_FROZEN', 'PENDING', ?, ?)`,
        )
        .bind(
          frzFulfilId,
          orderId,
          frozenDeliveryPaise,
          summary.frozenGroup.estimatedDeliveryText,
        ),
    );
    stmts.push(
      db
        .prepare(
          `INSERT INTO local_deliveries (
            id, fulfilment_id, origin_lat, origin_lng, dest_lat, dest_lng, distance_km, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
        )
        .bind(
          generateId("loc"),
          frzFulfilId,
          settings.origin_lat,
          settings.origin_lng,
          overrideCoords.latitude,
          overrideCoords.longitude,
          distKm,
        ),
    );
  }

  // Payment record (never pre-verified as PAID by browser)
  stmts.push(
    db
      .prepare(
        `INSERT INTO payments (
          id, order_id, provider, amount_paise, currency, status, signature_verified
        ) VALUES (?, ?, ?, ?, 'INR', 'INITIATED', 0)`,
      )
      .bind(generateId("pay"), orderId, params.paymentMethod, totalPaise),
  );

  // Coupon redemption
  if (couponId && discountPaise > 0) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO coupon_redemptions (id, coupon_id, user_id, order_id, discount_applied_paise)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(generateId("crd"), couponId, auth.user.id, orderId, discountPaise),
    );
    stmts.push(
      db
        .prepare(
          `UPDATE coupons SET used_count = used_count + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE id = ?`,
        )
        .bind(couponId),
    );
  }

  // Remove checked-out items from cart
  for (const item of checkoutItems) {
    stmts.push(
      db
        .prepare(`DELETE FROM cart_items WHERE id = ?`)
        .bind(item.id),
    );
  }

  await db.batch(stmts);

  // Mark cart converted if empty
  const remaining = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM cart_items WHERE cart_id = ?`)
    .bind(cartId)
    .first<{ cnt: number }>();

  if (Number(remaining?.cnt ?? 0) === 0) {
    await db
      .prepare(
        `UPDATE carts SET status = 'CONVERTED', coupon_code = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`,
      )
      .bind(cartId)
      .run()
      .catch(async () => {
        await db
          .prepare(
            `UPDATE carts SET status = 'CONVERTED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE id = ?`,
          )
          .bind(cartId)
          .run();
      });
  }

  await recordAuditLog(db, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "ORDER_PLACED",
    entityType: "order",
    entityId: orderId,
    after: {
      orderNumber,
      customerTier,
      totalPaise,
      paymentMethod: params.paymentMethod,
      packagingItems: pkgItems.length,
      frozenItems: frzItems.length,
    },
    ipHash: params.ipHash,
  });

  await createUserNotification(db, {
    userId: auth.user.id,
    title: `Order Confirmed · ${orderNumber}`,
    body: `Your order totaling ₹${(totalPaise / 100).toFixed(2)} has been placed and is queued for processing.`,
    category: "ORDER",
    actionUrl: `/orders/${orderId}`,
  });

  const detail = await getOrderDetail(db, orderId, auth);
  if (!detail) {
    throw new Error("Order created but could not be reloaded.");
  }

  return { order: detail, deduplicated: false };
}

export async function listUserOrders(
  db: D1Database,
  userId: string,
): Promise<OrderSummary[]> {
  const { results: orderRows } = await db
    .prepare(
      `SELECT o.id, o.order_number, o.customer_tier, o.status, o.payment_status,
              o.payment_method, o.subtotal_paise, o.discount_paise, o.shipping_paise,
              o.tax_paise, o.total_paise, o.coupon_code, o.created_at,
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
       WHERE o.user_id = ?
       ORDER BY o.created_at DESC
       LIMIT 50`,
    )
    .bind(userId)
    .all<{
      id: string;
      order_number: string;
      customer_tier: "RETAIL" | "WHOLESALE";
      status: OrderSummary["status"];
      payment_status: OrderSummary["paymentStatus"];
      payment_method: PaymentMethod;
      subtotal_paise: number;
      discount_paise: number;
      shipping_paise: number;
      tax_paise: number;
      total_paise: number;
      coupon_code: string | null;
      created_at: string;
      item_count: number;
      fulfilment_types_csv: string | null;
    }>();

  return orderRows.map((o) => ({
    id: o.id,
    orderNumber: o.order_number,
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
      ? (o.fulfilment_types_csv.split(",") as OrderSummary["fulfilmentTypes"])
      : [],
    createdAt: o.created_at,
  }));
}

export async function getOrderDetail(
  db: D1Database,
  orderId: string,
  auth: AuthContext,
): Promise<OrderDetail | null> {
  const orderRow = await db
    .prepare(`SELECT * FROM orders WHERE id = ? LIMIT 1`)
    .bind(orderId)
    .first<{
      id: string;
      order_number: string;
      user_id: string;
      customer_tier: "RETAIL" | "WHOLESALE";
      status: OrderSummary["status"];
      payment_status: OrderSummary["paymentStatus"];
      payment_method: PaymentMethod;
      subtotal_paise: number;
      discount_paise: number;
      shipping_paise: number;
      tax_paise: number;
      total_paise: number;
      coupon_code: string | null;
      shipping_address_snapshot_json: string;
      notes: string | null;
      created_at: string;
    }>();

  if (!orderRow) return null;
  if (orderRow.user_id !== auth.user.id && !auth.isAdminActive) {
    return null;
  }

  const [itemsRes, fulRes, payRow] = await Promise.all([
    db
      .prepare(`SELECT * FROM order_items WHERE order_id = ? ORDER BY created_at ASC`)
      .bind(orderId)
      .all<{
        id: string;
        product_id: string;
        fulfilment_type: "NATIONAL_PACKAGING" | "LOCAL_FROZEN";
        product_name_snapshot: string;
        sku_snapshot: string;
        pack_size_snapshot: string;
        unit_snapshot: string;
        quantity: number;
        unit_price_paise: number;
        discount_paise: number;
        line_total_paise: number;
      }>(),
    db
      .prepare(
        `SELECT f.*,
                s.courier_name, s.awb_number, s.tracking_url, s.weight_grams, s.status AS shipment_status,
                ld.distance_km, ld.delivery_slot, ld.driver_name, ld.driver_phone, ld.status AS local_status
         FROM fulfilments f
         LEFT JOIN shipments s ON s.fulfilment_id = f.id
         LEFT JOIN local_deliveries ld ON ld.fulfilment_id = f.id
         WHERE f.order_id = ?`,
      )
      .bind(orderId)
      .all<{
        id: string;
        fulfilment_type: "NATIONAL_PACKAGING" | "LOCAL_FROZEN";
        status: string;
        delivery_charge_paise: number;
        estimated_delivery_text: string | null;
        courier_name: string | null;
        awb_number: string | null;
        tracking_url: string | null;
        weight_grams: number | null;
        shipment_status: string | null;
        distance_km: number | null;
        delivery_slot: string | null;
        driver_name: string | null;
        driver_phone: string | null;
        local_status: string | null;
      }>(),
    db
      .prepare(
        `SELECT id, provider, amount_paise, status, signature_verified
         FROM payments WHERE order_id = ? ORDER BY created_at DESC LIMIT 1`,
      )
      .bind(orderId)
      .first<{
        id: string;
        provider: PaymentMethod;
        amount_paise: number;
        status: string;
        signature_verified: number;
      }>(),
  ]);

  const mappedItems: OrderItemView[] = itemsRes.results.map((oi) => ({
    id: oi.id,
    productId: oi.product_id,
    fulfilmentType: oi.fulfilment_type,
    productName: oi.product_name_snapshot,
    sku: oi.sku_snapshot,
    packSize: oi.pack_size_snapshot,
    unit: oi.unit_snapshot,
    quantity: oi.quantity,
    unitPricePaise: oi.unit_price_paise,
    discountPaise: oi.discount_paise,
    lineTotalPaise: oi.line_total_paise,
  }));

  const fulfilments: OrderFulfilmentView[] = fulRes.results.map((f) => ({
    id: f.id,
    fulfilmentType: f.fulfilment_type,
    status: f.status,
    deliveryChargePaise: f.delivery_charge_paise,
    estimatedDeliveryText: f.estimated_delivery_text,
    items: mappedItems.filter((i) => i.fulfilmentType === f.fulfilment_type),
    shipment:
      f.fulfilment_type === "NATIONAL_PACKAGING" && f.shipment_status
        ? {
            courierName: f.courier_name,
            awbNumber: f.awb_number,
            trackingUrl: f.tracking_url,
            weightGrams: f.weight_grams,
            status: f.shipment_status,
          }
        : null,
    localDelivery:
      f.fulfilment_type === "LOCAL_FROZEN" && f.local_status
        ? {
            distanceKm: Number(f.distance_km ?? 0),
            deliverySlot: f.delivery_slot,
            driverName: f.driver_name,
            driverPhone: f.driver_phone,
            status: f.local_status,
          }
        : null,
  }));

  const shippingAddress = JSON.parse(
    orderRow.shipping_address_snapshot_json,
  ) as OrderDetail["shippingAddress"];

  return {
    id: orderRow.id,
    orderNumber: orderRow.order_number,
    customerTier: orderRow.customer_tier,
    status: orderRow.status,
    paymentStatus: orderRow.payment_status,
    paymentMethod: orderRow.payment_method,
    subtotalPaise: orderRow.subtotal_paise,
    discountPaise: orderRow.discount_paise,
    shippingPaise: orderRow.shipping_paise,
    taxPaise: orderRow.tax_paise,
    totalPaise: orderRow.total_paise,
    couponCode: orderRow.coupon_code,
    itemCount: mappedItems.reduce((acc, i) => acc + i.quantity, 0),
    fulfilmentTypes: fulfilments.map((f) => f.fulfilmentType),
    createdAt: orderRow.created_at,
    shippingAddress,
    notes: orderRow.notes,
    fulfilments,
    payment: payRow
      ? {
          id: payRow.id,
          provider: payRow.provider,
          amountPaise: payRow.amount_paise,
          status: payRow.status,
          signatureVerified: payRow.signature_verified === 1,
        }
      : null,
  };
}

export async function reorderToCart(
  db: D1Database,
  orderId: string,
  auth: AuthContext,
): Promise<{
  addedCount: number;
  skippedItems: Array<{ productName: string; reason: string }>;
}> {
  const orderRow = await db
    .prepare(`SELECT id, user_id FROM orders WHERE id = ? LIMIT 1`)
    .bind(orderId)
    .first<{ id: string; user_id: string }>();

  if (!orderRow || orderRow.user_id !== auth.user.id) {
    throw new Error("Order not found.");
  }

  const { results: items } = await db
    .prepare(
      `SELECT product_id, product_name_snapshot, quantity FROM order_items WHERE order_id = ?`,
    )
    .bind(orderId)
    .all<{
      product_id: string;
      product_name_snapshot: string;
      quantity: number;
    }>();

  const { cartId } = await resolveActiveCart(db, auth, null, true);
  if (!cartId) {
    throw new Error("Could not initialize cart.");
  }

  const viewer = {
    wholesaleApproved: auth.user.wholesaleApproved,
    userId: auth.user.id,
  };

  let addedCount = 0;
  const skippedItems: Array<{ productName: string; reason: string }> = [];

  for (const oi of items) {
    const prod = await db
      .prepare(
        `SELECT p.id, p.is_active, p.is_temporarily_unavailable, p.min_order_qty,
                inv.stock_qty, inv.reserved_qty
         FROM products p
         LEFT JOIN inventory inv ON inv.product_id = p.id
         WHERE p.id = ? LIMIT 1`,
      )
      .bind(oi.product_id)
      .first<{
        id: string;
        is_active: number;
        is_temporarily_unavailable: number;
        min_order_qty: number;
        stock_qty: number | null;
        reserved_qty: number | null;
      }>();

    if (!prod || prod.is_active !== 1 || prod.is_temporarily_unavailable === 1) {
      skippedItems.push({
        productName: oi.product_name_snapshot,
        reason: "Currently inactive or temporarily unavailable",
      });
      continue;
    }

    const available =
      prod.stock_qty !== null
        ? Math.max(0, prod.stock_qty - (prod.reserved_qty ?? 0))
        : 0;
    const qtyToAdd = Math.max(oi.quantity, prod.min_order_qty);

    if (available < prod.min_order_qty) {
      skippedItems.push({
        productName: oi.product_name_snapshot,
        reason: "Out of stock",
      });
      continue;
    }

    const finalQty = Math.min(qtyToAdd, available);
    const priceCheck = await resolveUnitPriceForViewer(
      db,
      oi.product_id,
      finalQty,
      viewer,
    );
    if (!priceCheck) {
      skippedItems.push({
        productName: oi.product_name_snapshot,
        reason: "Price pending Admin setup",
      });
      continue;
    }

    await db
      .prepare(
        `INSERT INTO cart_items (id, cart_id, product_id, quantity)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(cart_id, product_id) DO UPDATE SET
           quantity = MIN(?, cart_items.quantity + excluded.quantity),
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
      )
      .bind(generateId("ci"), cartId, oi.product_id, finalQty, available)
      .run();

    addedCount++;
  }

  return { addedCount, skippedItems };
}
