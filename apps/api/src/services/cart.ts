import {
  calculateFrozenDeliveryPaise,
  calculateIncludedGstPaise,
  calculatePackagingShippingPaise,
  evaluateFrozenZone,
  type AppliedCouponView,
  type CartFulfilmentGroupSummary,
  type CartItemView,
  type CartSummaryResponse,
  type DeliveryCheckResult,
  type FulfilmentType,
} from "@rais/shared";
import { generateId, parseCookies } from "../lib/crypto";
import type { AuthContext } from "../types";
import type { ViewerPricingContext } from "./catalog";
import { checkDeliveryByPincode, getDeliverySettings } from "./delivery";

export const CART_COOKIE_NAME = "rais_cart";

export function extractGuestCartToken(request: Request): string | null {
  const headerToken = request.headers.get("X-Cart-Token")?.trim();
  if (headerToken && headerToken.length >= 16) return headerToken;

  const cookies = parseCookies(request.headers.get("Cookie") ?? undefined);
  const cookieToken = cookies[CART_COOKIE_NAME];
  if (cookieToken && cookieToken.length >= 16) return cookieToken;

  return null;
}

export function buildCartCookie(
  token: string,
  requestUrl: string,
  maxAgeSeconds = 60 * 60 * 24 * 30,
): string {
  const isHttps = requestUrl.startsWith("https://");
  const parts = [
    `${CART_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

export async function resolveUnitPriceForViewer(
  db: D1Database,
  productId: string,
  quantity: number,
  viewer: ViewerPricingContext,
): Promise<{
  unitPricePaise: number;
  pricingTierApplied: "RETAIL" | "WHOLESALE";
} | null> {
  if (viewer.wholesaleApproved) {
    const wholesaleRow = await db
      .prepare(
        `SELECT unit_price_paise, promo_price_paise
         FROM product_prices
         WHERE product_id = ?
           AND customer_tier = 'WHOLESALE'
           AND (customer_user_id IS NULL OR customer_user_id = ?)
           AND min_qty <= ?
           AND is_active = 1
         ORDER BY CASE WHEN customer_user_id IS NOT NULL THEN 0 ELSE 1 END ASC,
                  min_qty DESC
         LIMIT 1`,
      )
      .bind(productId, viewer.userId ?? "", quantity)
      .first<{ unit_price_paise: number; promo_price_paise: number | null }>();

    if (wholesaleRow && wholesaleRow.unit_price_paise > 0) {
      return {
        unitPricePaise:
          wholesaleRow.promo_price_paise ?? wholesaleRow.unit_price_paise,
        pricingTierApplied: "WHOLESALE",
      };
    }

    // Check Customer Price Group tier if user belongs to a named partner group
    try {
      const groupRow = await db
        .prepare(
          `SELECT pp.unit_price_paise, pp.promo_price_paise
           FROM user_price_group_members m
           INNER JOIN customer_price_groups g ON g.id = m.price_group_id AND g.is_active = 1
           INNER JOIN product_prices pp ON pp.price_group_id = g.id
           WHERE m.user_id = ?
             AND pp.product_id = ?
             AND pp.min_qty <= ?
             AND pp.is_active = 1
           ORDER BY pp.min_qty DESC
           LIMIT 1`,
        )
        .bind(viewer.userId ?? "", productId, quantity)
        .first<{ unit_price_paise: number; promo_price_paise: number | null }>();

      if (groupRow && groupRow.unit_price_paise > 0) {
        return {
          unitPricePaise: groupRow.promo_price_paise ?? groupRow.unit_price_paise,
          pricingTierApplied: "WHOLESALE",
        };
      }
    } catch {
      // Price groups optional in unit test mocks
    }
  }

  const retailRow = await db
    .prepare(
      `SELECT unit_price_paise, promo_price_paise
       FROM product_prices
       WHERE product_id = ?
         AND customer_tier = 'RETAIL'
         AND customer_user_id IS NULL
         AND min_qty <= ?
         AND is_active = 1
       ORDER BY min_qty DESC
       LIMIT 1`,
    )
    .bind(productId, quantity)
    .first<{ unit_price_paise: number; promo_price_paise: number | null }>();

  if (retailRow && retailRow.unit_price_paise > 0) {
    return {
      unitPricePaise: retailRow.promo_price_paise ?? retailRow.unit_price_paise,
      pricingTierApplied: "RETAIL",
    };
  }

  return null;
}

export async function mergeGuestCartIntoUserCart(
  db: D1Database,
  userId: string,
  guestToken: string | null,
): Promise<void> {
  if (!guestToken) return;

  const guestCart = await db
    .prepare(
      `SELECT id FROM carts WHERE guest_token = ? AND status = 'ACTIVE' LIMIT 1`,
    )
    .bind(guestToken)
    .first<{ id: string }>();

  if (!guestCart) return;

  let userCart = await db
    .prepare(
      `SELECT id FROM carts WHERE user_id = ? AND status = 'ACTIVE' LIMIT 1`,
    )
    .bind(userId)
    .first<{ id: string }>();

  if (!userCart) {
    await db
      .prepare(
        `UPDATE carts
         SET user_id = ?, guest_token = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`,
      )
      .bind(userId, guestCart.id)
      .run();
    return;
  }

  const { results: guestItems } = await db
    .prepare(`SELECT product_id, quantity FROM cart_items WHERE cart_id = ?`)
    .bind(guestCart.id)
    .all<{ product_id: string; quantity: number }>();

  const stmts: D1PreparedStatement[] = [];
  for (const item of guestItems) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO cart_items (id, cart_id, product_id, quantity)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(cart_id, product_id) DO UPDATE SET
             quantity = cart_items.quantity + excluded.quantity,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
        )
        .bind(generateId("ci"), userCart.id, item.product_id, item.quantity),
    );
  }
  stmts.push(
    db
      .prepare(
        `UPDATE carts SET status = 'CONVERTED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
      )
      .bind(guestCart.id),
  );

  if (stmts.length > 0) {
    await db.batch(stmts);
  }
}

export async function resolveActiveCart(
  db: D1Database,
  auth: AuthContext | null,
  guestToken: string | null,
  createIfMissing: boolean,
): Promise<{
  cartId: string | null;
  newGuestToken: string | null;
}> {
  if (auth) {
    if (guestToken) {
      await mergeGuestCartIntoUserCart(db, auth.user.id, guestToken);
    }

    const existing = await db
      .prepare(
        `SELECT id FROM carts WHERE user_id = ? AND status = 'ACTIVE' LIMIT 1`,
      )
      .bind(auth.user.id)
      .first<{ id: string }>();

    if (existing) return { cartId: existing.id, newGuestToken: null };
    if (!createIfMissing) return { cartId: null, newGuestToken: null };

    const newId = generateId("crt");
    await db
      .prepare(
        `INSERT INTO carts (id, user_id, status) VALUES (?, ?, 'ACTIVE')`,
      )
      .bind(newId, auth.user.id)
      .run();
    return { cartId: newId, newGuestToken: null };
  }

  if (guestToken) {
    const existing = await db
      .prepare(
        `SELECT id FROM carts WHERE guest_token = ? AND status = 'ACTIVE' LIMIT 1`,
      )
      .bind(guestToken)
      .first<{ id: string }>();
    if (existing) return { cartId: existing.id, newGuestToken: null };
  }

  if (!createIfMissing) return { cartId: null, newGuestToken: null };

  const token = guestToken || generateId("gtok") + "_" + crypto.randomUUID();
  const newId = generateId("crt");
  await db
    .prepare(
      `INSERT INTO carts (id, guest_token, status) VALUES (?, ?, 'ACTIVE')`,
    )
    .bind(newId, token)
    .run();
  return { cartId: newId, newGuestToken: token };
}

interface CartJoinedRow {
  cart_item_id: string;
  product_id: string;
  quantity: number;
  sku: string;
  name: string;
  slug: string;
  fulfilment_type: FulfilmentType;
  pack_size: string;
  unit: string;
  weight_grams: number;
  min_order_qty: number;
  is_temporarily_unavailable: number;
  is_active: number;
  is_sample_placeholder: number;
  image_url: string | null;
  hsn_code?: string | null;
  gst_rate_bps?: number | null;
  stock_qty: number | null;
  reserved_qty: number | null;
}

interface CouponRow {
  id: string;
  code: string;
  description: string;
  discount_type: "PERCENT" | "FLAT_PAISE";
  discount_value: number;
  min_order_paise: number;
  max_discount_paise: number | null;
  eligible_tier: "ALL" | "RETAIL" | "WHOLESALE";
  usage_limit: number | null;
  used_count: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: number;
}

export async function validateAndCalculateCoupon(
  db: D1Database,
  rawCode: string,
  subtotalPaise: number,
  viewerTier: "RETAIL" | "WHOLESALE",
): Promise<{
  couponId: string | null;
  applied: AppliedCouponView | null;
  error: string | null;
}> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { couponId: null, applied: null, error: null };
  }

  const row = await db
    .prepare(`SELECT * FROM coupons WHERE UPPER(code) = ? LIMIT 1`)
    .bind(code)
    .first<CouponRow>();

  if (!row || row.is_active !== 1) {
    return { couponId: null, applied: null, error: "Invalid or inactive coupon code." };
  }

  const nowIso = new Date().toISOString();
  if (row.starts_at && nowIso < row.starts_at) {
    return { couponId: null, applied: null, error: "This coupon is not active yet." };
  }
  if (row.ends_at && nowIso > row.ends_at) {
    return { couponId: null, applied: null, error: "This coupon has expired." };
  }
  if (row.usage_limit !== null && row.used_count >= row.usage_limit) {
    return { couponId: null, applied: null, error: "Coupon redemption limit reached." };
  }
  if (row.eligible_tier !== "ALL" && row.eligible_tier !== viewerTier) {
    return {
      couponId: null,
      applied: null,
      error: `This coupon is only valid for ${row.eligible_tier.toLowerCase()} accounts.`,
    };
  }
  if (subtotalPaise < row.min_order_paise) {
    return {
      couponId: null,
      applied: null,
      error: `Minimum order value of Rs. ${(row.min_order_paise / 100).toFixed(0)} required for ${row.code}.`,
    };
  }

  let discountPaise =
    row.discount_type === "PERCENT"
      ? Math.round((subtotalPaise * row.discount_value) / 100)
      : row.discount_value;

  if (row.max_discount_paise !== null) {
    discountPaise = Math.min(discountPaise, row.max_discount_paise);
  }
  discountPaise = Math.min(discountPaise, subtotalPaise);

  return {
    couponId: row.id,
    applied: {
      code: row.code,
      description: row.description,
      discountPaise,
    },
    error: null,
  };
}

function buildEmptyGroup(
  fulfilmentType: FulfilmentType,
  message: string,
): CartFulfilmentGroupSummary {
  return {
    fulfilmentType,
    items: [],
    itemCount: 0,
    subtotalPaise: 0,
    totalWeightGrams: 0,
    eligible: true,
    eligibilityMessage: message,
    deliveryChargePaise: 0,
    estimatedDeliveryText: null,
  };
}

export async function evaluateCartSummary(
  db: D1Database,
  params: {
    cartId: string | null;
    pincode: string | null;
    couponCode?: string | null;
    viewer: ViewerPricingContext;
    overrideCoords?: { latitude: number; longitude: number } | null;
    packagingOnly?: boolean;
  },
): Promise<CartSummaryResponse> {
  const cleanPin =
    params.pincode && /^[1-9][0-9]{5}$/.test(params.pincode.trim())
      ? params.pincode.trim()
      : null;

  const deliveryCheck: DeliveryCheckResult | null = cleanPin
    ? await checkDeliveryByPincode(db, cleanPin)
    : null;

  const packagingGroup = buildEmptyGroup(
    "NATIONAL_PACKAGING",
    "Pan-India courier shipping",
  );
  const frozenGroup = buildEmptyGroup(
    "LOCAL_FROZEN",
    "50 km Rayachoty cold-chain dispatch",
  );

  if (!params.cartId) {
    return {
      cartId: null,
      pincode: cleanPin,
      deliveryCheck,
      packagingGroup,
      frozenGroup,
      appliedCoupon: null,
      couponError: null,
      totals: {
        itemCount: 0,
        subtotalPaise: 0,
        discountPaise: 0,
        packagingShippingPaise: 0,
        frozenDeliveryPaise: 0,
        shippingPaise: 0,
        taxPaise: 0,
        includedTaxPaise: 0,
        grandTotalPaise: 0,
        checkoutAllowedAll: false,
        checkoutPackagingOnlyAllowed: false,
      },
    };
  }

  const { results } = await db
    .prepare(
      `SELECT
         ci.id AS cart_item_id,
         ci.product_id,
         ci.quantity,
         p.sku, p.name, p.slug, p.fulfilment_type,
         p.pack_size, p.unit, p.weight_grams, p.min_order_qty,
         p.hsn_code, p.gst_rate_bps,
         p.is_temporarily_unavailable, p.is_active, p.is_sample_placeholder,
         pi.image_url,
         inv.stock_qty, inv.reserved_qty
       FROM cart_items ci
       INNER JOIN products p ON p.id = ci.product_id
       LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary = 1
       LEFT JOIN inventory inv ON inv.product_id = p.id
       WHERE ci.cart_id = ?
       ORDER BY ci.created_at ASC`,
    )
    .bind(params.cartId)
    .all<CartJoinedRow>();

  for (const row of results) {
    if (row.is_active !== 1) continue;
    const resolvedPrice = await resolveUnitPriceForViewer(
      db,
      row.product_id,
      row.quantity,
      params.viewer,
    );
    if (!resolvedPrice) continue;

    const availableStock =
      row.stock_qty !== null
        ? Math.max(0, row.stock_qty - (row.reserved_qty ?? 0))
        : 0;
    const lineTotalPaise = resolvedPrice.unitPricePaise * row.quantity;
    const gstRateBps = Number(row.gst_rate_bps ?? 0);
    const includedTaxPaise = calculateIncludedGstPaise(
      lineTotalPaise,
      gstRateBps,
    );

    const itemView: CartItemView = {
      id: row.cart_item_id,
      productId: row.product_id,
      sku: row.sku,
      name: row.name,
      slug: row.slug,
      fulfilmentType: row.fulfilment_type,
      imageUrl: row.image_url,
      packSize: row.pack_size,
      unit: row.unit,
      weightGrams: Number(row.weight_grams),
      minOrderQty: row.min_order_qty,
      quantity: row.quantity,
      unitPricePaise: resolvedPrice.unitPricePaise,
      lineTotalPaise,
      pricingTierApplied: resolvedPrice.pricingTierApplied,
      availableStock,
      isTemporarilyUnavailable: row.is_temporarily_unavailable === 1,
      isSampleListing: row.is_sample_placeholder === 1,
      gstRateBps,
      hsnCode: row.hsn_code ?? null,
      includedTaxPaise,
    };

    const targetGroup =
      row.fulfilment_type === "LOCAL_FROZEN" ? frozenGroup : packagingGroup;
    targetGroup.items.push(itemView);
    targetGroup.itemCount += row.quantity;
    targetGroup.subtotalPaise += lineTotalPaise;
    targetGroup.totalWeightGrams += Number(row.weight_grams) * row.quantity;
  }

  const settings = await getDeliverySettings(db);

  // Evaluate Packaging Group delivery rules & weight-based courier cost
  if (packagingGroup.items.length > 0) {
    const anyPkgUnavailable = packagingGroup.items.some(
      (i) => i.isTemporarilyUnavailable || i.availableStock < i.quantity,
    );
    if (!deliveryCheck) {
      packagingGroup.eligible = false;
      packagingGroup.eligibilityMessage =
        "Enter a delivery PIN code to verify courier serviceability and shipping charges.";
    } else if (!deliveryCheck.packaging.serviceable) {
      packagingGroup.eligible = false;
      packagingGroup.eligibilityMessage = deliveryCheck.packaging.message;
    } else if (anyPkgUnavailable) {
      packagingGroup.eligible = false;
      packagingGroup.eligibilityMessage =
        "One or more packaging items exceed available stock or are temporarily unavailable.";
    } else {
      const zoneCode = deliveryCheck.location?.zoneCode ?? "REST_OF_INDIA";
      const ruleRow = await db
        .prepare(
          `SELECT base_charge_paise, per_extra_500g_paise, free_above_paise,
                  estimated_days_min, estimated_days_max
           FROM shipping_rules
           WHERE zone_code = ? AND is_active = 1
           ORDER BY min_weight_grams ASC
           LIMIT 1`,
        )
        .bind(zoneCode)
        .first<{
          base_charge_paise: number;
          per_extra_500g_paise: number;
          free_above_paise: number | null;
          estimated_days_min: number;
          estimated_days_max: number;
        }>();

      packagingGroup.eligible = true;
      packagingGroup.eligibilityMessage = deliveryCheck.packaging.message;
      packagingGroup.estimatedDeliveryText = ruleRow
        ? `${ruleRow.estimated_days_min}–${ruleRow.estimated_days_max} business days`
        : deliveryCheck.packaging.estimatedDeliveryText;
      packagingGroup.deliveryChargePaise = ruleRow
        ? calculatePackagingShippingPaise({
            totalWeightGrams: packagingGroup.totalWeightGrams,
            subtotalPaise: packagingGroup.subtotalPaise,
            rule: {
              baseChargePaise: ruleRow.base_charge_paise,
              perExtra500gPaise: ruleRow.per_extra_500g_paise,
              freeAbovePaise: ruleRow.free_above_paise,
            },
          })
        : (deliveryCheck.packaging.baseChargePaise ?? 0);
    }
  }

  // Evaluate Frozen Group delivery rules & strict 50 km radius check
  if (frozenGroup.items.length > 0) {
    const anyFrzUnavailable = frozenGroup.items.some(
      (i) => i.isTemporarilyUnavailable || i.availableStock < i.quantity,
    );

    if (anyFrzUnavailable) {
      frozenGroup.eligible = false;
      frozenGroup.eligibilityMessage =
        "One or more frozen items exceed available stock or are temporarily marked unavailable by Admin.";
    } else if (settings.frozen_temporarily_paused === 1) {
      frozenGroup.eligible = false;
      frozenGroup.eligibilityMessage =
        "Frozen deliveries are temporarily paused by RAIS Admin. Packaging orders can still be placed.";
    } else if (params.overrideCoords) {
      const zoneEval = evaluateFrozenZone({
        origin: {
          latitude: settings.origin_lat,
          longitude: settings.origin_lng,
        },
        destination: params.overrideCoords,
        radiusKm: settings.frozen_radius_km,
        temporarilyPaused: false,
      });
      frozenGroup.eligible = zoneEval.eligible;
      frozenGroup.eligibilityMessage = zoneEval.eligible
        ? `Eligible for RAIS local cold-chain delivery (${zoneEval.distanceKm} km from Rayachoty).`
        : `Selected address is ${zoneEval.distanceKm} km from RAIS Agencies, outside the ${zoneEval.radiusKm} km cold-chain radius.`;
      if (zoneEval.eligible) {
        frozenGroup.estimatedDeliveryText = settings.frozen_eta_text;
        frozenGroup.deliveryChargePaise = calculateFrozenDeliveryPaise({
          subtotalPaise: frozenGroup.subtotalPaise,
          baseChargePaise: settings.frozen_base_charge_paise,
          freeAbovePaise: settings.frozen_free_above_paise,
        });
      }
    } else if (!deliveryCheck) {
      frozenGroup.eligible = false;
      frozenGroup.eligibilityMessage = `Enter a delivery PIN code to verify the ${settings.frozen_radius_km} km Rayachoty frozen zone.`;
    } else if (!deliveryCheck.frozen.eligible) {
      frozenGroup.eligible = false;
      frozenGroup.eligibilityMessage = deliveryCheck.frozen.message;
    } else {
      frozenGroup.eligible = true;
      frozenGroup.eligibilityMessage = deliveryCheck.frozen.message;
      frozenGroup.estimatedDeliveryText = settings.frozen_eta_text;
      frozenGroup.deliveryChargePaise = calculateFrozenDeliveryPaise({
        subtotalPaise: frozenGroup.subtotalPaise,
        baseChargePaise: settings.frozen_base_charge_paise,
        freeAbovePaise: settings.frozen_free_above_paise,
      });
    }
  }

  const subtotalPaise = params.packagingOnly
    ? packagingGroup.subtotalPaise
    : packagingGroup.subtotalPaise + frozenGroup.subtotalPaise;
  const itemCount = packagingGroup.itemCount + frozenGroup.itemCount;
  const viewerTier = params.viewer.wholesaleApproved ? "WHOLESALE" : "RETAIL";

  const couponEval =
    params.couponCode && subtotalPaise > 0
      ? await validateAndCalculateCoupon(
          db,
          params.couponCode,
          subtotalPaise,
          viewerTier,
        )
      : { couponId: null, applied: null, error: null };

  const discountPaise = couponEval.applied?.discountPaise ?? 0;
  const packagingShippingPaise = packagingGroup.deliveryChargePaise;
  const frozenDeliveryPaise = params.packagingOnly
    ? 0
    : frozenGroup.deliveryChargePaise;
  const shippingPaise = packagingShippingPaise + frozenDeliveryPaise;
  const taxPaise = 0; // Product unit prices are GST-inclusive display rates
  const activeCartItems = params.packagingOnly
    ? packagingGroup.items
    : [...packagingGroup.items, ...frozenGroup.items];
  const includedTaxPaise = activeCartItems.reduce(
    (sum, item) => sum + (item.includedTaxPaise ?? 0),
    0,
  );
  const grandTotalPaise = Math.max(0, subtotalPaise - discountPaise + shippingPaise + taxPaise);

  const hasPackaging = packagingGroup.items.length > 0;
  const hasFrozen = frozenGroup.items.length > 0;

  const checkoutAllowedAll =
    itemCount > 0 &&
    (!hasPackaging || packagingGroup.eligible) &&
    (!hasFrozen || frozenGroup.eligible);

  const checkoutPackagingOnlyAllowed =
    hasPackaging && packagingGroup.eligible;

  return {
    cartId: params.cartId,
    pincode: cleanPin,
    deliveryCheck,
    packagingGroup,
    frozenGroup,
    appliedCoupon: couponEval.applied,
    couponError: couponEval.error,
    totals: {
      itemCount,
      subtotalPaise,
      discountPaise,
      packagingShippingPaise,
      frozenDeliveryPaise,
      shippingPaise,
      taxPaise,
      includedTaxPaise,
      grandTotalPaise,
      checkoutAllowedAll,
      checkoutPackagingOnlyAllowed,
    },
  };
}
