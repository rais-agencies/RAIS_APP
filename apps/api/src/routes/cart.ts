import { Hono } from "hono";
import { z } from "zod";
import { generateId } from "../lib/crypto";
import {
  buildCartCookie,
  evaluateCartSummary,
  extractGuestCartToken,
  resolveActiveCart,
  resolveUnitPriceForViewer,
} from "../services/cart";
import type { AppEnv } from "../types";

export const cartRoutes = new Hono<AppEnv>();

function getViewer(auth: AppEnv["Variables"]["auth"]) {
  return {
    wholesaleApproved: Boolean(auth?.user.wholesaleApproved),
    userId: auth?.user.id ?? null,
  };
}

async function resolvePersistedCouponCode(
  db: D1Database,
  cartId: string | null,
  explicitCoupon: string | undefined,
): Promise<string | null> {
  if (explicitCoupon !== undefined) {
    const trimmed = explicitCoupon.trim().toUpperCase();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (!cartId) return null;
  const row = await db
    .prepare(`SELECT coupon_code FROM carts WHERE id = ? LIMIT 1`)
    .bind(cartId)
    .first<{ coupon_code: string | null }>()
    .catch(() => null);
  return row?.coupon_code?.trim() || null;
}

async function syncCartCouponColumn(
  db: D1Database,
  cartId: string | null,
  nextCoupon: string | null,
): Promise<void> {
  if (!cartId) return;
  await db
    .prepare(
      `UPDATE carts SET coupon_code = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
    )
    .bind(nextCoupon, cartId)
    .run()
    .catch(() => undefined);
}

cartRoutes.get("/", async (c) => {
  const auth = c.get("auth");
  const guestToken = extractGuestCartToken(c.req.raw);
  const pincode = c.req.query("pincode") ?? null;
  const couponParam = c.req.query("coupon");
  const packagingOnly = c.req.query("packagingOnly") === "1";

  const { cartId } = await resolveActiveCart(c.env.DB, auth, guestToken, false);
  const effectiveCoupon = await resolvePersistedCouponCode(
    c.env.DB,
    cartId,
    couponParam,
  );
  const summary = await evaluateCartSummary(c.env.DB, {
    cartId,
    pincode,
    couponCode: effectiveCoupon,
    viewer: getViewer(auth),
    packagingOnly,
  });

  if (couponParam !== undefined && cartId) {
    await syncCartCouponColumn(
      c.env.DB,
      cartId,
      summary.appliedCoupon ? summary.appliedCoupon.code : null,
    );
  }

  return c.json({ ok: true, data: summary });
});

const couponBodySchema = z.object({
  couponCode: z.string().trim().max(40),
  pincode: z.string().trim().optional(),
  packagingOnly: z.boolean().optional(),
});

cartRoutes.put("/coupon", async (c) => {
  const auth = c.get("auth");
  const guestToken = extractGuestCartToken(c.req.raw);
  const body = await c.req.json().catch(() => null);
  const parsed = couponBodySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid coupon code" }, 400);
  }

  const { cartId } = await resolveActiveCart(c.env.DB, auth, guestToken, false);
  const cleanCode = parsed.data.couponCode.trim().toUpperCase();
  const summary = await evaluateCartSummary(c.env.DB, {
    cartId,
    pincode: parsed.data.pincode ?? null,
    couponCode: cleanCode || null,
    viewer: getViewer(auth),
    packagingOnly: Boolean(parsed.data.packagingOnly),
  });

  if (cartId) {
    await syncCartCouponColumn(
      c.env.DB,
      cartId,
      summary.appliedCoupon ? summary.appliedCoupon.code : null,
    );
  }

  return c.json({ ok: true, data: summary });
});

const addCartItemSchema = z.object({
  productId: z.string().trim().min(1),
  quantity: z.coerce.number().int().min(1).max(10000),
  pincode: z.string().trim().optional(),
  couponCode: z.string().trim().optional(),
});

cartRoutes.post("/items", async (c) => {
  const auth = c.get("auth");
  const guestToken = extractGuestCartToken(c.req.raw);
  const body = await c.req.json().catch(() => null);
  const parsed = addCartItemSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid cart item input",
      },
      400,
    );
  }

  const viewer = getViewer(auth);
  const prod = await c.env.DB.prepare(
    `SELECT p.id, p.name, p.min_order_qty, p.is_active, p.is_temporarily_unavailable,
            inv.stock_qty, inv.reserved_qty
     FROM products p
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE p.id = ? LIMIT 1`,
  )
    .bind(parsed.data.productId)
    .first<{
      id: string;
      name: string;
      min_order_qty: number;
      is_active: number;
      is_temporarily_unavailable: number;
      stock_qty: number | null;
      reserved_qty: number | null;
    }>();

  if (!prod || prod.is_active !== 1) {
    return c.json({ ok: false, error: "Product not found or inactive" }, 404);
  }

  if (prod.is_temporarily_unavailable === 1) {
    return c.json(
      { ok: false, error: `${prod.name} is temporarily unavailable` },
      400,
    );
  }

  const { cartId, newGuestToken } = await resolveActiveCart(
    c.env.DB,
    auth,
    guestToken,
    true,
  );
  if (!cartId) {
    return c.json({ ok: false, error: "Could not create cart" }, 500);
  }

  const existingItem = await c.env.DB.prepare(
    `SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ? LIMIT 1`,
  )
    .bind(cartId, prod.id)
    .first<{ id: string; quantity: number }>();

  const nextQty = (existingItem?.quantity ?? 0) + parsed.data.quantity;

  if (nextQty < prod.min_order_qty) {
    return c.json(
      {
        ok: false,
        error: `Minimum order quantity for ${prod.name} is ${prod.min_order_qty}.`,
      },
      400,
    );
  }

  const priceCheck = await resolveUnitPriceForViewer(
    c.env.DB,
    prod.id,
    nextQty,
    viewer,
  );
  if (!priceCheck) {
    return c.json(
      {
        ok: false,
        error:
          "Pricing for this SKU has not been configured by RAIS Admin yet.",
      },
      400,
    );
  }

  const available =
    prod.stock_qty !== null
      ? Math.max(0, prod.stock_qty - (prod.reserved_qty ?? 0))
      : 0;

  if (available < nextQty) {
    return c.json(
      {
        ok: false,
        error: `Requested quantity (${nextQty}) exceeds available stock (${available}).`,
      },
      400,
    );
  }

  await c.env.DB.prepare(
    `INSERT INTO cart_items (id, cart_id, product_id, quantity)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(cart_id, product_id) DO UPDATE SET
       quantity = ?,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  )
    .bind(generateId("ci"), cartId, prod.id, nextQty, nextQty)
    .run();

  if (newGuestToken) {
    c.header("Set-Cookie", buildCartCookie(newGuestToken, c.req.url));
    c.header("X-Cart-Token", newGuestToken);
  }

  const persistedCoupon = await resolvePersistedCouponCode(
    c.env.DB,
    cartId,
    parsed.data.couponCode,
  );
  const summary = await evaluateCartSummary(c.env.DB, {
    cartId,
    pincode: parsed.data.pincode ?? null,
    couponCode: persistedCoupon,
    viewer,
  });

  return c.json({ ok: true, data: summary }, 201);
});

const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(10000),
  pincode: z.string().trim().optional(),
  couponCode: z.string().trim().optional(),
});

cartRoutes.patch("/items/:productId", async (c) => {
  const auth = c.get("auth");
  const guestToken = extractGuestCartToken(c.req.raw);
  const productId = c.req.param("productId");
  const body = await c.req.json().catch(() => null);
  const parsed = updateCartItemSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid quantity" }, 400);
  }

  const { cartId } = await resolveActiveCart(c.env.DB, auth, guestToken, false);
  if (!cartId) {
    return c.json({ ok: false, error: "Cart not found" }, 404);
  }

  const viewer = getViewer(auth);

  if (parsed.data.quantity === 0) {
    await c.env.DB.prepare(
      `DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?`,
    )
      .bind(cartId, productId)
      .run();
  } else {
    const prod = await c.env.DB.prepare(
      `SELECT p.id, p.name, p.min_order_qty, p.is_active, p.is_temporarily_unavailable,
              inv.stock_qty, inv.reserved_qty
       FROM products p
       LEFT JOIN inventory inv ON inv.product_id = p.id
       WHERE p.id = ? LIMIT 1`,
    )
      .bind(productId)
      .first<{
        id: string;
        name: string;
        min_order_qty: number;
        is_active: number;
        is_temporarily_unavailable: number;
        stock_qty: number | null;
        reserved_qty: number | null;
      }>();

    if (!prod || prod.is_active !== 1) {
      return c.json({ ok: false, error: "Product not found" }, 404);
    }

    if (parsed.data.quantity < prod.min_order_qty) {
      return c.json(
        {
          ok: false,
          error: `Minimum order quantity is ${prod.min_order_qty}.`,
        },
        400,
      );
    }

    const available =
      prod.stock_qty !== null
        ? Math.max(0, prod.stock_qty - (prod.reserved_qty ?? 0))
        : 0;
    if (available < parsed.data.quantity) {
      return c.json(
        {
          ok: false,
          error: `Only ${available} unit(s) available in stock.`,
        },
        400,
      );
    }

    await c.env.DB.prepare(
      `UPDATE cart_items
       SET quantity = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE cart_id = ? AND product_id = ?`,
    )
      .bind(parsed.data.quantity, cartId, productId)
      .run();
  }

  const persistedCoupon = await resolvePersistedCouponCode(
    c.env.DB,
    cartId,
    parsed.data.couponCode,
  );
  const summary = await evaluateCartSummary(c.env.DB, {
    cartId,
    pincode: parsed.data.pincode ?? null,
    couponCode: persistedCoupon,
    viewer,
  });

  return c.json({ ok: true, data: summary });
});

cartRoutes.delete("/items/:productId", async (c) => {
  const auth = c.get("auth");
  const guestToken = extractGuestCartToken(c.req.raw);
  const productId = c.req.param("productId");
  const pincode = c.req.query("pincode") ?? null;
  const couponCode = c.req.query("coupon") ?? null;

  const { cartId } = await resolveActiveCart(c.env.DB, auth, guestToken, false);
  if (cartId) {
    await c.env.DB.prepare(
      `DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?`,
    )
      .bind(cartId, productId)
      .run();
  }

  const couponParam = c.req.query("coupon");
  const persistedCoupon = await resolvePersistedCouponCode(
    c.env.DB,
    cartId,
    couponParam,
  );
  const summary = await evaluateCartSummary(c.env.DB, {
    cartId,
    pincode,
    couponCode: persistedCoupon,
    viewer: getViewer(auth),
  });

  return c.json({ ok: true, data: summary });
});

cartRoutes.delete("/", async (c) => {
  const auth = c.get("auth");
  const guestToken = extractGuestCartToken(c.req.raw);
  const { cartId } = await resolveActiveCart(c.env.DB, auth, guestToken, false);
  if (cartId) {
    await c.env.DB.prepare(`DELETE FROM cart_items WHERE cart_id = ?`)
      .bind(cartId)
      .run();
    await syncCartCouponColumn(c.env.DB, cartId, null);
  }
  const summary = await evaluateCartSummary(c.env.DB, {
    cartId,
    pincode: null,
    couponCode: null,
    viewer: getViewer(auth),
  });
  return c.json({ ok: true, data: summary });
});
