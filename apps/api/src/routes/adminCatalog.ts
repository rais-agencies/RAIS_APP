import { Hono } from "hono";
import { z } from "zod";
import { FULFILMENT_TYPES, type AdminProductRecord } from "@rais/shared";
import { getClientIpHash, recordAuditLog } from "../lib/audit";
import { buildCsvDocument, parseCsvRecords } from "../lib/csv";
import { generateId } from "../lib/crypto";
import { purgeStorefrontHomeCache } from "../services/merchandising";
import type { AppEnv } from "../types";

export const adminCatalogRoutes = new Hono<AppEnv>();

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replaceAll("&", " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// --- Products List ---
adminCatalogRoutes.get("/products", async (c) => {
  const q = c.req.query("q")?.trim() ?? "";
  const fulfilment = c.req.query("fulfilment");
  const status = c.req.query("status");
  const tag = c.req.query("tag");

  const conditions: string[] = [];
  const bindings: (string | number)[] = [];

  if (q) {
    const p = `%${q}%`;
    conditions.push("(p.name LIKE ? OR p.sku LIKE ? OR c.name LIKE ?)");
    bindings.push(p, p, p);
  }
  if (fulfilment === "NATIONAL_PACKAGING" || fulfilment === "LOCAL_FROZEN") {
    conditions.push("p.fulfilment_type = ?");
    bindings.push(fulfilment);
  }
  if (status === "active") {
    conditions.push("p.is_active = 1");
  } else if (status === "inactive") {
    conditions.push("p.is_active = 0");
  }
  if (tag === "deal_of_day") {
    conditions.push("p.is_deal_of_day = 1");
  } else if (tag === "best_seller") {
    conditions.push("p.is_best_seller = 1");
  } else if (tag === "featured") {
    conditions.push("p.is_featured = 1");
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const { results } = await c.env.DB.prepare(
    `SELECT
       p.*,
       c.name AS category_name,
       b.name AS brand_name,
       pp_ret.unit_price_paise AS retail_price_paise,
       pp_ret.promo_price_paise AS retail_promo_paise,
       pp_b2b.unit_price_paise AS wholesale_price_paise,
       pp_b2b.promo_price_paise AS wholesale_promo_paise,
       COALESCE(inv.stock_qty, 0) AS stock_qty,
       COALESCE(inv.reserved_qty, 0) AS reserved_qty,
       COALESCE(inv.low_stock_threshold, 10) AS low_stock_threshold
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN brands b ON b.id = p.brand_id
     LEFT JOIN product_prices pp_ret
       ON pp_ret.product_id = p.id
       AND pp_ret.customer_tier = 'RETAIL'
       AND pp_ret.customer_user_id IS NULL
       AND pp_ret.min_qty = 1
       AND pp_ret.is_active = 1
     LEFT JOIN product_prices pp_b2b
       ON pp_b2b.product_id = p.id
       AND pp_b2b.customer_tier = 'WHOLESALE'
       AND pp_b2b.customer_user_id IS NULL
       AND pp_b2b.min_qty = 1
       AND pp_b2b.is_active = 1
     LEFT JOIN inventory inv ON inv.product_id = p.id
     ${where}
     ORDER BY p.is_sample_placeholder ASC, p.updated_at DESC, p.name ASC`,
  )
    .bind(...bindings)
    .all<any>();

  const { results: imgRows } = await c.env.DB.prepare(
    `SELECT id, product_id, image_url, alt_text, is_primary, is_placeholder
     FROM product_images
     ORDER BY is_primary DESC, sort_order ASC`,
  ).all<any>();

  const imgMap = new Map<string, AdminProductRecord["images"]>();
  for (const img of imgRows) {
    const arr = imgMap.get(img.product_id) ?? [];
    arr.push({
      id: img.id,
      imageUrl: img.image_url,
      altText: img.alt_text,
      isPrimary: img.is_primary === 1,
      isPlaceholder: img.is_placeholder === 1,
    });
    imgMap.set(img.product_id, arr);
  }

  const products: AdminProductRecord[] = results.map((r) => ({
    id: r.id,
    sku: r.sku,
    name: r.name,
    slug: r.slug,
    categoryId: r.category_id,
    categoryName: r.category_name,
    brandId: r.brand_id,
    brandName: r.brand_name,
    fulfilmentType: r.fulfilment_type,
    shortDescription: r.short_description,
    description: r.description,
    specificationsJson: r.specifications_json,
    packSize: r.pack_size,
    unit: r.unit,
    weightGrams: Number(r.weight_grams),
    cartonQuantity: r.carton_quantity,
    minOrderQty: r.min_order_qty,
    isFeatured: r.is_featured === 1,
    isBestSeller: r.is_best_seller === 1,
    isDealOfDay: r.is_deal_of_day === 1,
    isNewArrival: r.is_new_arrival === 1,
    isTemporarilyUnavailable: r.is_temporarily_unavailable === 1,
    isActive: r.is_active === 1,
    isSamplePlaceholder: r.is_sample_placeholder === 1,
    retailPricePaise: r.retail_price_paise,
    retailPromoPaise: r.retail_promo_paise,
    wholesalePricePaise: r.wholesale_price_paise,
    wholesalePromoPaise: r.wholesale_promo_paise,
    stockQty: Number(r.stock_qty ?? 0),
    reservedQty: Number(r.reserved_qty ?? 0),
    lowStockThreshold: Number(r.low_stock_threshold ?? 10),
    images: imgMap.get(r.id) ?? [],
  }));

  return c.json({ ok: true, data: { products } });
});

const productUpsertSchema = z.object({
  sku: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().max(180).optional(),
  categoryId: z.string().trim().min(1),
  brandId: z.string().trim().nullable().optional(),
  fulfilmentType: z.enum([
    FULFILMENT_TYPES.NATIONAL_PACKAGING,
    FULFILMENT_TYPES.LOCAL_FROZEN,
  ]),
  shortDescription: z.string().trim().max(400).default(""),
  description: z.string().trim().max(2000).default(""),
  specificationsJson: z.string().trim().default("{}"),
  packSize: z.string().trim().min(1).max(60),
  unit: z.string().trim().min(1).max(40),
  weightGrams: z.coerce.number().int().min(1).max(500000),
  cartonQuantity: z.coerce.number().int().min(1).nullable().optional(),
  minOrderQty: z.coerce.number().int().min(1).default(1),
  isFeatured: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isDealOfDay: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isTemporarilyUnavailable: z.boolean().default(false),
  isActive: z.boolean().default(true),
  isSamplePlaceholder: z.boolean().default(false),
  retailPriceInr: z.coerce.number().min(0).nullable().optional(),
  retailPromoInr: z.coerce.number().min(0).nullable().optional(),
  wholesalePriceInr: z.coerce.number().min(0).nullable().optional(),
  wholesalePromoInr: z.coerce.number().min(0).nullable().optional(),
  stockQty: z.coerce.number().int().min(0).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(10),
  imageUrls: z.array(z.string().trim().min(1)).optional(),
});

async function upsertTierPrice(
  db: D1Database,
  productId: string,
  tier: "RETAIL" | "WHOLESALE",
  unitPriceInr: number | null | undefined,
  promoPriceInr: number | null | undefined,
): Promise<D1PreparedStatement[]> {
  const stmts: D1PreparedStatement[] = [];
  if (unitPriceInr === undefined) return stmts;

  if (unitPriceInr === null || unitPriceInr <= 0) {
    stmts.push(
      db
        .prepare(
          `DELETE FROM product_prices
           WHERE product_id = ? AND customer_tier = ? AND customer_user_id IS NULL AND min_qty = 1`,
        )
        .bind(productId, tier),
    );
    return stmts;
  }

  const unitPaise = Math.round(unitPriceInr * 100);
  const promoPaise =
    promoPriceInr !== null &&
    promoPriceInr !== undefined &&
    promoPriceInr > 0 &&
    promoPriceInr < unitPriceInr
      ? Math.round(promoPriceInr * 100)
      : null;

  stmts.push(
    db
      .prepare(
        `DELETE FROM product_prices
         WHERE product_id = ? AND customer_tier = ? AND customer_user_id IS NULL AND min_qty = 1`,
      )
      .bind(productId, tier),
    db
      .prepare(
        `INSERT INTO product_prices (
          id, product_id, customer_tier, customer_user_id, min_qty,
          unit_price_paise, promo_price_paise, currency, is_active
        ) VALUES (?, ?, ?, NULL, 1, ?, ?, 'INR', 1)`,
      )
      .bind(generateId("prc"), productId, tier, unitPaise, promoPaise),
  );

  return stmts;
}

adminCatalogRoutes.post("/products", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = productUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid product payload",
        details: parsed.error.flatten(),
      },
      400,
    );
  }

  const d = parsed.data;
  const productId = generateId("prod");
  const slug = d.slug?.trim() || `${slugify(d.name)}-${d.sku.toLowerCase()}`;
  const ipHash = await getClientIpHash(c.req.raw);

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO products (
        id, sku, name, slug, category_id, brand_id, fulfilment_type,
        short_description, description, specifications_json,
        pack_size, unit, weight_grams, carton_quantity, min_order_qty,
        is_featured, is_best_seller, is_deal_of_day, is_new_arrival,
        is_temporarily_unavailable, is_active, is_sample_placeholder
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      productId,
      d.sku,
      d.name,
      slug,
      d.categoryId,
      d.brandId || null,
      d.fulfilmentType,
      d.shortDescription,
      d.description,
      d.specificationsJson,
      d.packSize,
      d.unit,
      d.weightGrams,
      d.cartonQuantity ?? null,
      d.minOrderQty,
      d.isFeatured ? 1 : 0,
      d.isBestSeller ? 1 : 0,
      d.isDealOfDay ? 1 : 0,
      d.isNewArrival ? 1 : 0,
      d.isTemporarilyUnavailable ? 1 : 0,
      d.isActive ? 1 : 0,
      d.isSamplePlaceholder ? 1 : 0,
    ),
    c.env.DB.prepare(
      `INSERT INTO inventory (product_id, stock_qty, reserved_qty, low_stock_threshold)
       VALUES (?, ?, 0, ?)`,
    ).bind(productId, d.stockQty, d.lowStockThreshold),
  ];

  stmts.push(
    ...(await upsertTierPrice(
      c.env.DB,
      productId,
      "RETAIL",
      d.retailPriceInr,
      d.retailPromoInr,
    )),
  );
  stmts.push(
    ...(await upsertTierPrice(
      c.env.DB,
      productId,
      "WHOLESALE",
      d.wholesalePriceInr,
      d.wholesalePromoInr,
    )),
  );

  if (d.imageUrls && d.imageUrls.length > 0) {
    d.imageUrls.forEach((url, idx) => {
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO product_images (id, product_id, image_url, alt_text, is_primary, is_placeholder, sort_order)
           VALUES (?, ?, ?, ?, ?, 0, ?)`,
        ).bind(generateId("img"), productId, url, d.name, idx === 0 ? 1 : 0, idx),
      );
    });
  }

  try {
    await c.env.DB.batch(stmts);
  } catch (err) {
    return c.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Could not create product (verify SKU/slug uniqueness)",
      },
      400,
    );
  }

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "PRODUCT_CREATED",
    entityType: "product",
    entityId: productId,
    after: {
      sku: d.sku,
      name: d.name,
      retailPriceInr: d.retailPriceInr,
      wholesalePriceInr: d.wholesalePriceInr,
      stockQty: d.stockQty,
      isBestSeller: d.isBestSeller,
      isDealOfDay: d.isDealOfDay,
    },
    ipHash,
  });

  await purgeStorefrontHomeCache(c.req.url);

  return c.json({ ok: true, data: { id: productId, slug } }, 201);
});

adminCatalogRoutes.put("/products/:id", async (c) => {
  const auth = c.get("auth")!;
  const productId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = productUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid product update",
      },
      400,
    );
  }

  const existing = await c.env.DB.prepare(
    `SELECT id, sku, name, is_active FROM products WHERE id = ? LIMIT 1`,
  )
    .bind(productId)
    .first<{ id: string; sku: string; name: string; is_active: number }>();

  if (!existing) {
    return c.json({ ok: false, error: "Product not found" }, 404);
  }

  const d = parsed.data;
  const ipHash = await getClientIpHash(c.req.raw);

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE products SET
        sku = ?, name = ?, category_id = ?, brand_id = ?, fulfilment_type = ?,
        short_description = ?, description = ?, specifications_json = ?,
        pack_size = ?, unit = ?, weight_grams = ?, carton_quantity = ?, min_order_qty = ?,
        is_featured = ?, is_best_seller = ?, is_deal_of_day = ?, is_new_arrival = ?,
        is_temporarily_unavailable = ?, is_active = ?, is_sample_placeholder = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    ).bind(
      d.sku,
      d.name,
      d.categoryId,
      d.brandId || null,
      d.fulfilmentType,
      d.shortDescription,
      d.description,
      d.specificationsJson,
      d.packSize,
      d.unit,
      d.weightGrams,
      d.cartonQuantity ?? null,
      d.minOrderQty,
      d.isFeatured ? 1 : 0,
      d.isBestSeller ? 1 : 0,
      d.isDealOfDay ? 1 : 0,
      d.isNewArrival ? 1 : 0,
      d.isTemporarilyUnavailable ? 1 : 0,
      d.isActive ? 1 : 0,
      d.isSamplePlaceholder ? 1 : 0,
      productId,
    ),
    c.env.DB.prepare(
      `INSERT INTO inventory (product_id, stock_qty, reserved_qty, low_stock_threshold)
       VALUES (?, ?, 0, ?)
       ON CONFLICT(product_id) DO UPDATE SET
         stock_qty = excluded.stock_qty,
         low_stock_threshold = excluded.low_stock_threshold,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    ).bind(productId, d.stockQty, d.lowStockThreshold),
  ];

  stmts.push(
    ...(await upsertTierPrice(
      c.env.DB,
      productId,
      "RETAIL",
      d.retailPriceInr,
      d.retailPromoInr,
    )),
  );
  stmts.push(
    ...(await upsertTierPrice(
      c.env.DB,
      productId,
      "WHOLESALE",
      d.wholesalePriceInr,
      d.wholesalePromoInr,
    )),
  );

  if (d.imageUrls !== undefined) {
    stmts.push(
      c.env.DB.prepare(`DELETE FROM product_images WHERE product_id = ?`).bind(
        productId,
      ),
    );
    d.imageUrls.forEach((url, idx) => {
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO product_images (id, product_id, image_url, alt_text, is_primary, is_placeholder, sort_order)
           VALUES (?, ?, ?, ?, ?, 0, ?)`,
        ).bind(generateId("img"), productId, url, d.name, idx === 0 ? 1 : 0, idx),
      );
    });
  }

  await c.env.DB.batch(stmts);

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "PRODUCT_UPDATED",
    entityType: "product",
    entityId: productId,
    before: existing,
    after: {
      sku: d.sku,
      name: d.name,
      retailPriceInr: d.retailPriceInr,
      wholesalePriceInr: d.wholesalePriceInr,
      stockQty: d.stockQty,
      isActive: d.isActive,
      isTemporarilyUnavailable: d.isTemporarilyUnavailable,
      isBestSeller: d.isBestSeller,
      isDealOfDay: d.isDealOfDay,
    },
    ipHash,
  });

  await purgeStorefrontHomeCache(c.req.url);

  return c.json({ ok: true, data: { id: productId, updated: true } });
});

// Quick inline price/stock/availability/merchandising patch endpoint
const quickPatchSchema = z.object({
  retailPriceInr: z.coerce.number().min(0).nullable().optional(),
  retailPromoInr: z.coerce.number().min(0).nullable().optional(),
  wholesalePriceInr: z.coerce.number().min(0).nullable().optional(),
  stockQty: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  isTemporarilyUnavailable: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isBestSeller: z.boolean().optional(),
  isDealOfDay: z.boolean().optional(),
});

adminCatalogRoutes.patch("/products/:id/quick", async (c) => {
  const auth = c.get("auth")!;
  const productId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = quickPatchSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid quick update values" }, 400);
  }

  const existing = await c.env.DB.prepare(
    `SELECT id, sku, is_active, is_temporarily_unavailable, is_featured, is_best_seller, is_deal_of_day
     FROM products WHERE id = ? LIMIT 1`,
  )
    .bind(productId)
    .first<{
      id: string;
      sku: string;
      is_active: number;
      is_temporarily_unavailable: number;
      is_featured?: number;
      is_best_seller?: number;
      is_deal_of_day?: number;
    }>();

  if (!existing) {
    return c.json({ ok: false, error: "Product not found" }, 404);
  }

  const d = parsed.data;
  const stmts: D1PreparedStatement[] = [];

  if (
    d.isActive !== undefined ||
    d.isTemporarilyUnavailable !== undefined ||
    d.isFeatured !== undefined ||
    d.isBestSeller !== undefined ||
    d.isDealOfDay !== undefined
  ) {
    stmts.push(
      c.env.DB.prepare(
        `UPDATE products SET
          is_active = ?,
          is_temporarily_unavailable = ?,
          is_featured = ?,
          is_best_seller = ?,
          is_deal_of_day = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`,
      ).bind(
        d.isActive !== undefined ? (d.isActive ? 1 : 0) : existing.is_active,
        d.isTemporarilyUnavailable !== undefined
          ? d.isTemporarilyUnavailable
            ? 1
            : 0
          : existing.is_temporarily_unavailable,
        d.isFeatured !== undefined ? (d.isFeatured ? 1 : 0) : (existing.is_featured ?? 0),
        d.isBestSeller !== undefined ? (d.isBestSeller ? 1 : 0) : (existing.is_best_seller ?? 0),
        d.isDealOfDay !== undefined ? (d.isDealOfDay ? 1 : 0) : (existing.is_deal_of_day ?? 0),
        productId,
      ),
    );
  }

  if (d.stockQty !== undefined) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO inventory (product_id, stock_qty, reserved_qty, low_stock_threshold)
         VALUES (?, ?, 0, 10)
         ON CONFLICT(product_id) DO UPDATE SET
           stock_qty = excluded.stock_qty,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
      ).bind(productId, d.stockQty),
    );
  }

  if (d.retailPriceInr !== undefined || d.retailPromoInr !== undefined) {
    const existingRetail = await c.env.DB.prepare(
      `SELECT unit_price_paise, promo_price_paise
       FROM product_prices
       WHERE product_id = ? AND customer_tier = 'RETAIL' AND customer_user_id IS NULL AND min_qty = 1 AND is_active = 1
       LIMIT 1`,
    )
      .bind(productId)
      .first<{ unit_price_paise: number; promo_price_paise: number | null }>();

    const nextRetailInr =
      d.retailPriceInr !== undefined
        ? d.retailPriceInr
        : existingRetail?.unit_price_paise
          ? existingRetail.unit_price_paise / 100
          : null;
    const nextPromoInr =
      d.retailPromoInr !== undefined
        ? d.retailPromoInr
        : existingRetail?.promo_price_paise
          ? existingRetail.promo_price_paise / 100
          : null;

    stmts.push(
      ...(await upsertTierPrice(
        c.env.DB,
        productId,
        "RETAIL",
        nextRetailInr,
        nextPromoInr,
      )),
    );
  }

  if (d.wholesalePriceInr !== undefined) {
    stmts.push(
      ...(await upsertTierPrice(
        c.env.DB,
        productId,
        "WHOLESALE",
        d.wholesalePriceInr,
        null,
      )),
    );
  }

  if (stmts.length > 0) {
    await c.env.DB.batch(stmts);
  }

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "PRODUCT_QUICK_UPDATED",
    entityType: "product",
    entityId: productId,
    after: d,
    ipHash: await getClientIpHash(c.req.raw),
  });

  await purgeStorefrontHomeCache(c.req.url);

  return c.json({ ok: true, data: { id: productId, updated: true } });
});

// --- Products CSV Export & Import ---
adminCatalogRoutes.get("/products/export.csv", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT p.sku, p.name, c.slug AS category_slug, COALESCE(b.slug, '') AS brand_slug,
            p.fulfilment_type, p.pack_size, p.unit, p.weight_grams, p.min_order_qty,
            p.is_active, p.is_temporarily_unavailable,
            pp_ret.unit_price_paise AS retail_paise,
            pp_b2b.unit_price_paise AS wholesale_paise,
            COALESCE(inv.stock_qty, 0) AS stock_qty
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN brands b ON b.id = p.brand_id
     LEFT JOIN product_prices pp_ret
       ON pp_ret.product_id = p.id AND pp_ret.customer_tier = 'RETAIL' AND pp_ret.customer_user_id IS NULL AND pp_ret.min_qty = 1 AND pp_ret.is_active = 1
     LEFT JOIN product_prices pp_b2b
       ON pp_b2b.product_id = p.id AND pp_b2b.customer_tier = 'WHOLESALE' AND pp_b2b.customer_user_id IS NULL AND pp_b2b.min_qty = 1 AND pp_b2b.is_active = 1
     LEFT JOIN inventory inv ON inv.product_id = p.id
     ORDER BY p.sku ASC`,
  ).all<any>();

  const csv = buildCsvDocument(
    [
      "sku",
      "name",
      "category_slug",
      "brand_slug",
      "fulfilment_type",
      "pack_size",
      "unit",
      "weight_grams",
      "min_order_qty",
      "retail_price_inr",
      "wholesale_price_inr",
      "stock_qty",
      "is_active",
      "is_temporarily_unavailable",
    ],
    results.map((r) => [
      r.sku,
      r.name,
      r.category_slug,
      r.brand_slug,
      r.fulfilment_type,
      r.pack_size,
      r.unit,
      r.weight_grams,
      r.min_order_qty,
      r.retail_paise ? (r.retail_paise / 100).toFixed(2) : "",
      r.wholesale_paise ? (r.wholesale_paise / 100).toFixed(2) : "",
      r.stock_qty,
      r.is_active,
      r.is_temporarily_unavailable,
    ]),
  );

  c.header("Content-Type", "text/csv; charset=utf-8");
  c.header(
    "Content-Disposition",
    'attachment; filename="rais-products-export.csv"',
  );
  return c.body(csv);
});

const csvImportSchema = z.object({
  csvText: z.string().min(10).max(500_000),
});

adminCatalogRoutes.post("/products/import-csv", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = csvImportSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Provide valid CSV text" }, 400);
  }

  const records = parseCsvRecords(parsed.data.csvText);
  if (records.length === 0) {
    return c.json(
      { ok: false, error: "CSV contains no data rows" },
      400,
    );
  }

  const [catRows, brandRows] = await Promise.all([
    c.env.DB.prepare(`SELECT id, slug FROM categories`).all<{
      id: string;
      slug: string;
    }>(),
    c.env.DB.prepare(`SELECT id, slug FROM brands`).all<{
      id: string;
      slug: string;
    }>(),
  ]);

  const catBySlug = new Map(catRows.results.map((r) => [r.slug, r.id]));
  const brandBySlug = new Map(brandRows.results.map((r) => [r.slug, r.id]));

  let importedCount = 0;
  const errors: string[] = [];

  for (let i = 0; i < records.length; i++) {
    const rec = records[i]!;
    const rowNum = i + 2;
    const sku = rec.sku?.trim();
    const name = rec.name?.trim();
    const catSlug = rec.category_slug?.trim();
    const fulfilment = rec.fulfilment_type?.trim();

    if (!sku || !name || !catSlug) {
      errors.push(`Row ${rowNum}: sku, name, and category_slug are required.`);
      continue;
    }

    const categoryId = catBySlug.get(catSlug);
    if (!categoryId) {
      errors.push(`Row ${rowNum} (${sku}): unknown category_slug '${catSlug}'.`);
      continue;
    }

    if (
      fulfilment !== "NATIONAL_PACKAGING" &&
      fulfilment !== "LOCAL_FROZEN"
    ) {
      errors.push(
        `Row ${rowNum} (${sku}): fulfilment_type must be NATIONAL_PACKAGING or LOCAL_FROZEN.`,
      );
      continue;
    }

    const brandId = rec.brand_slug ? (brandBySlug.get(rec.brand_slug) ?? null) : null;
    const weightGrams = Math.max(1, Number.parseInt(rec.weight_grams || "500", 10) || 500);
    const minOrderQty = Math.max(1, Number.parseInt(rec.min_order_qty || "1", 10) || 1);
    const stockQty = Math.max(0, Number.parseInt(rec.stock_qty || "0", 10) || 0);
    const isActive = rec.is_active === "0" ? 0 : 1;
    const isUnavailable = rec.is_temporarily_unavailable === "1" ? 1 : 0;

    const existing = await c.env.DB.prepare(
      `SELECT id FROM products WHERE sku = ? LIMIT 1`,
    )
      .bind(sku)
      .first<{ id: string }>();

    const productId = existing?.id ?? generateId("prod");
    const stmts: D1PreparedStatement[] = [];

    if (existing) {
      stmts.push(
        c.env.DB.prepare(
          `UPDATE products SET
            name = ?, category_id = ?, brand_id = ?, fulfilment_type = ?,
            pack_size = ?, unit = ?, weight_grams = ?, min_order_qty = ?,
            is_active = ?, is_temporarily_unavailable = ?,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE id = ?`,
        ).bind(
          name,
          categoryId,
          brandId,
          fulfilment,
          rec.pack_size || "1 Pack",
          rec.unit || "Pack",
          weightGrams,
          minOrderQty,
          isActive,
          isUnavailable,
          productId,
        ),
      );
    } else {
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO products (
            id, sku, name, slug, category_id, brand_id, fulfilment_type,
            pack_size, unit, weight_grams, min_order_qty,
            is_active, is_temporarily_unavailable, is_sample_placeholder
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        ).bind(
          productId,
          sku,
          name,
          `${slugify(name)}-${sku.toLowerCase()}`,
          categoryId,
          brandId,
          fulfilment,
          rec.pack_size || "1 Pack",
          rec.unit || "Pack",
          weightGrams,
          minOrderQty,
          isActive,
          isUnavailable,
        ),
      );
    }

    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO inventory (product_id, stock_qty, reserved_qty, low_stock_threshold)
         VALUES (?, ?, 0, 10)
         ON CONFLICT(product_id) DO UPDATE SET stock_qty = excluded.stock_qty`,
      ).bind(productId, stockQty),
    );

    if (rec.retail_price_inr !== undefined && rec.retail_price_inr !== "") {
      const val = Number.parseFloat(rec.retail_price_inr);
      if (!Number.isNaN(val)) {
        stmts.push(
          ...(await upsertTierPrice(c.env.DB, productId, "RETAIL", val, null)),
        );
      }
    }

    if (
      rec.wholesale_price_inr !== undefined &&
      rec.wholesale_price_inr !== ""
    ) {
      const val = Number.parseFloat(rec.wholesale_price_inr);
      if (!Number.isNaN(val)) {
        stmts.push(
          ...(await upsertTierPrice(
            c.env.DB,
            productId,
            "WHOLESALE",
            val,
            null,
          )),
        );
      }
    }

    await c.env.DB.batch(stmts);
    importedCount++;
  }

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "PRODUCTS_CSV_IMPORTED",
    entityType: "product",
    entityId: "bulk",
    after: { importedCount, errorCount: errors.length },
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({ ok: true, data: { importedCount, errors } });
});

// --- Categories & Brands Management ---
adminCatalogRoutes.get("/categories", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT c.*, COUNT(p.id) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.sort_order ASC, c.name ASC`,
  ).all<any>();

  return c.json({
    ok: true,
    data: {
      categories: results.map((r) => ({
        id: r.id,
        name: r.name,
        slug: r.slug,
        fulfilmentType: r.fulfilment_type,
        description: r.description,
        imageUrl: r.image_url,
        sortOrder: r.sort_order,
        isActive: r.is_active === 1,
        productCount: Number(r.product_count ?? 0),
      })),
    },
  });
});

const categorySchema = z.object({
  id: z.string().trim().optional(),
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(90).optional(),
  fulfilmentType: z.enum(["NATIONAL_PACKAGING", "LOCAL_FROZEN", "MIXED"]),
  description: z.string().trim().max(400).default(""),
  imageUrl: z.string().trim().nullable().optional(),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

adminCatalogRoutes.post("/categories", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid category details" }, 400);
  }

  const d = parsed.data;
  const id = d.id || `cat-${slugify(d.name)}`;
  const slug = d.slug?.trim() || slugify(d.name);

  await c.env.DB.prepare(
    `INSERT INTO categories (id, name, slug, fulfilment_type, description, image_url, sort_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       slug = excluded.slug,
       fulfilment_type = excluded.fulfilment_type,
       description = excluded.description,
       image_url = excluded.image_url,
       sort_order = excluded.sort_order,
       is_active = excluded.is_active,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  )
    .bind(
      id,
      d.name,
      slug,
      d.fulfilmentType,
      d.description,
      d.imageUrl || null,
      d.sortOrder,
      d.isActive ? 1 : 0,
    )
    .run();

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "CATEGORY_SAVED",
    entityType: "category",
    entityId: id,
    after: { name: d.name, fulfilmentType: d.fulfilmentType, isActive: d.isActive },
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({ ok: true, data: { id, slug } });
});

adminCatalogRoutes.get("/brands", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT b.*, COUNT(p.id) AS product_count
     FROM brands b
     LEFT JOIN products p ON p.brand_id = b.id
     GROUP BY b.id
     ORDER BY b.is_featured DESC, b.name ASC`,
  ).all<any>();

  return c.json({
    ok: true,
    data: {
      brands: results.map((b) => ({
        id: b.id,
        name: b.name,
        slug: b.slug,
        description: b.description,
        isFeatured: b.is_featured === 1,
        isActive: b.is_active === 1,
        productCount: Number(b.product_count ?? 0),
      })),
    },
  });
});

const brandSchema = z.object({
  id: z.string().trim().optional(),
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(90).optional(),
  description: z.string().trim().max(400).optional(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

adminCatalogRoutes.post("/brands", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = brandSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid brand details" }, 400);
  }

  const d = parsed.data;
  const id = d.id || `brand-${slugify(d.name)}`;
  const slug = d.slug?.trim() || slugify(d.name);

  await c.env.DB.prepare(
    `INSERT INTO brands (id, name, slug, description, is_featured, is_active)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       slug = excluded.slug,
       description = excluded.description,
       is_featured = excluded.is_featured,
       is_active = excluded.is_active,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  )
    .bind(
      id,
      d.name,
      slug,
      d.description || null,
      d.isFeatured ? 1 : 0,
      d.isActive ? 1 : 0,
    )
    .run();

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "BRAND_SAVED",
    entityType: "brand",
    entityId: id,
    after: { name: d.name, isFeatured: d.isFeatured, isActive: d.isActive },
    ipHash: await getClientIpHash(c.req.raw),
  });

  return c.json({ ok: true, data: { id, slug } });
});
