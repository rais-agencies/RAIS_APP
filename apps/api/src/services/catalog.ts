import type {
  BrandSummary,
  CatalogPreviewItem,
  CategorySummary,
  FulfilmentType,
  StorefrontHomeResponse,
} from "@rais/shared";
import { getDeliverySettings } from "./delivery";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  fulfilment_type: FulfilmentType | "MIXED";
  description: string;
  image_url: string | null;
  product_count: number;
}

interface BrandRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  is_featured: number;
}

interface ProductPreviewRow {
  id: string;
  sku: string;
  name: string;
  slug: string;
  fulfilment_type: FulfilmentType;
  category_name: string;
  category_slug: string;
  brand_name: string | null;
  short_description: string;
  pack_size: string;
  unit: string;
  min_order_qty: number;
  carton_quantity: number | null;
  image_url: string | null;
  is_placeholder: number | null;
  is_sample_placeholder: number;
  is_featured: number;
  is_best_seller: number;
  is_new_arrival: number;
  is_temporarily_unavailable: number;
  retail_price_paise: number | null;
  promo_price_paise: number | null;
  stock_qty: number | null;
  reserved_qty: number | null;
}

function mapProductRow(row: ProductPreviewRow): CatalogPreviewItem {
  const hasPrice = row.retail_price_paise !== null && row.retail_price_paise > 0;
  let stockStatus: CatalogPreviewItem["stockStatus"] = "PENDING_ADMIN_ENTRY";

  if (row.stock_qty !== null) {
    const available = row.stock_qty - (row.reserved_qty ?? 0);
    stockStatus = available > 0 ? "IN_STOCK" : "OUT_OF_STOCK";
  }

  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    slug: row.slug,
    fulfilmentType: row.fulfilment_type,
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    brandName: row.brand_name,
    shortDescription: row.short_description,
    packSize: row.pack_size,
    unit: row.unit,
    minOrderQty: row.min_order_qty,
    cartonQuantity: row.carton_quantity,
    imageUrl: row.image_url,
    isPlaceholderAsset: row.is_placeholder === 1 || row.is_sample_placeholder === 1,
    isSampleListing: row.is_sample_placeholder === 1,
    isFeatured: row.is_featured === 1,
    isBestSeller: row.is_best_seller === 1,
    isNewArrival: row.is_new_arrival === 1,
    isTemporarilyUnavailable: row.is_temporarily_unavailable === 1,
    pricingStatus: hasPrice ? "CONFIGURED" : "PENDING_ADMIN_ENTRY",
    retailPricePaise: hasPrice ? row.retail_price_paise : null,
    promoPricePaise: hasPrice ? row.promo_price_paise : null,
    stockStatus,
  };
}

/**
 * Public catalog query strictly fetches RETAIL pricing only.
 * Wholesale pricing is never exposed on public endpoints.
 */
export async function queryCatalogPreview(
  db: D1Database,
  filters: {
    q?: string;
    fulfilment?: FulfilmentType | "ALL";
    categorySlug?: string;
    limit?: number;
  },
): Promise<CatalogPreviewItem[]> {
  const conditions: string[] = ["p.is_active = 1"];
  const bindings: (string | number)[] = [];

  if (filters.fulfilment && filters.fulfilment !== "ALL") {
    conditions.push("p.fulfilment_type = ?");
    bindings.push(filters.fulfilment);
  }

  if (filters.categorySlug) {
    conditions.push("c.slug = ?");
    bindings.push(filters.categorySlug);
  }

  if (filters.q && filters.q.trim().length > 0) {
    const pattern = `%${filters.q.trim()}%`;
    conditions.push(
      "(p.name LIKE ? OR p.short_description LIKE ? OR c.name LIKE ? OR COALESCE(b.name, '') LIKE ? OR p.sku LIKE ?)",
    );
    bindings.push(pattern, pattern, pattern, pattern, pattern);
  }

  const limit = Math.min(Math.max(filters.limit ?? 24, 1), 60);
  bindings.push(limit);

  const sql = `
    SELECT
      p.id, p.sku, p.name, p.slug, p.fulfilment_type,
      c.name AS category_name, c.slug AS category_slug,
      b.name AS brand_name,
      p.short_description, p.pack_size, p.unit, p.min_order_qty, p.carton_quantity,
      p.is_sample_placeholder, p.is_featured, p.is_best_seller, p.is_new_arrival,
      p.is_temporarily_unavailable,
      pi.image_url, pi.is_placeholder,
      pp.unit_price_paise AS retail_price_paise,
      pp.promo_price_paise AS promo_price_paise,
      inv.stock_qty, inv.reserved_qty
    FROM products p
    INNER JOIN categories c ON c.id = p.category_id
    LEFT JOIN brands b ON b.id = p.brand_id
    LEFT JOIN product_images pi
      ON pi.product_id = p.id AND pi.is_primary = 1
    LEFT JOIN product_prices pp
      ON pp.product_id = p.id
      AND pp.customer_tier = 'RETAIL'
      AND pp.customer_user_id IS NULL
      AND pp.min_qty = 1
      AND pp.is_active = 1
    LEFT JOIN inventory inv ON inv.product_id = p.id
    WHERE ${conditions.join(" AND ")}
    ORDER BY p.is_featured DESC, p.is_best_seller DESC, p.created_at DESC
    LIMIT ?
  `;

  const { results } = await db
    .prepare(sql)
    .bind(...bindings)
    .all<ProductPreviewRow>();

  return results.map(mapProductRow);
}

export async function getStorefrontHome(
  db: D1Database,
): Promise<StorefrontHomeResponse> {
  const settings = await getDeliverySettings(db);

  const { results: categoryRows } = await db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.fulfilment_type, c.description, c.image_url,
              COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
       WHERE c.is_active = 1
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`,
    )
    .all<CategoryRow>();

  const { results: brandRows } = await db
    .prepare(
      `SELECT id, name, slug, description, is_featured
       FROM brands
       WHERE is_active = 1
       ORDER BY is_featured DESC, name ASC`,
    )
    .all<BrandRow>();

  const [packagingPreviews, frozenPreviews, countsRow] = await Promise.all([
    queryCatalogPreview(db, { fulfilment: "NATIONAL_PACKAGING", limit: 8 }),
    queryCatalogPreview(db, { fulfilment: "LOCAL_FROZEN", limit: 8 }),
    db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM pincode_directory WHERE packaging_serviceable = 1) AS verified_pincodes,
          (SELECT COUNT(*) FROM products WHERE is_active = 1 AND is_sample_placeholder = 0) AS configured_products,
          (SELECT COUNT(*) FROM products WHERE is_active = 1 AND is_sample_placeholder = 1) AS sample_previews`,
      )
      .first<{
        verified_pincodes: number;
        configured_products: number;
        sample_previews: number;
      }>(),
  ]);

  const categories: CategorySummary[] = categoryRows.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    fulfilmentType: c.fulfilment_type,
    description: c.description,
    imageUrl: c.image_url,
    productCount: Number(c.product_count ?? 0),
  }));

  const brands: BrandSummary[] = brandRows.map((b) => ({
    id: b.id,
    name: b.name,
    slug: b.slug,
    description: b.description,
    isFeatured: b.is_featured === 1,
  }));

  return {
    store: {
      name: settings.origin_name,
      addressLine: settings.origin_address,
      district: "Annamayya District",
      state: "Andhra Pradesh",
      pincode: settings.origin_pincode,
      phone: "9347453135",
      frozenRadiusKm: settings.frozen_radius_km,
      frozenTemporarilyPaused: settings.frozen_temporarily_paused === 1,
    },
    categories,
    packagingPreviews,
    frozenPreviews,
    brands,
    stats: {
      totalCategories: categories.length,
      packagingCategories: categories.filter(
        (c) => c.fulfilmentType === "NATIONAL_PACKAGING",
      ).length,
      frozenCategories: categories.filter(
        (c) => c.fulfilmentType === "LOCAL_FROZEN",
      ).length,
      verifiedPincodesCount: Number(countsRow?.verified_pincodes ?? 0),
      configuredProductsCount: Number(countsRow?.configured_products ?? 0),
      samplePreviewCount: Number(countsRow?.sample_previews ?? 0),
    },
  };
}
