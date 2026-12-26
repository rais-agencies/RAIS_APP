import type {
  BrandSummary,
  CatalogAvailabilityFilter,
  CatalogPageResponse,
  CatalogPreviewItem,
  CatalogSortOption,
  CatalogTagFilter,
  CategorySummary,
  FulfilmentType,
  ProductDetail,
  ProductImageItem,
  SearchSuggestionsResponse,
  StorefrontHomeResponse,
  WholesaleBulkSlab,
} from "@rais/shared";
import { checkDeliveryByPincode, getDeliverySettings } from "./delivery";
import { getStorefrontSettings } from "./merchandising";

export interface ViewerPricingContext {
  wholesaleApproved: boolean;
  userId: string | null;
}

const PUBLIC_RETAIL_VIEWER: ViewerPricingContext = {
  wholesaleApproved: false,
  userId: null,
};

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
  product_count?: number;
}

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  slug: string;
  fulfilment_type: FulfilmentType;
  category_id: string;
  category_name: string;
  category_slug: string;
  category_fulfilment_type: FulfilmentType | "MIXED";
  category_description: string;
  category_image_url: string | null;
  brand_id: string | null;
  brand_name: string | null;
  brand_slug: string | null;
  brand_description: string | null;
  brand_is_featured: number | null;
  short_description: string;
  description: string;
  specifications_json: string;
  pack_size: string;
  unit: string;
  weight_grams: number;
  min_order_qty: number;
  carton_quantity: number | null;
  image_url: string | null;
  is_placeholder: number | null;
  is_sample_placeholder: number;
  is_featured: number;
  is_best_seller: number;
  is_deal_of_day?: number;
  is_new_arrival: number;
  is_temporarily_unavailable: number;
  retail_price_paise: number | null;
  promo_price_paise: number | null;
  wholesale_price_paise?: number | null;
  wholesale_promo_price_paise?: number | null;
  variant_group_id?: string | null;
  variant_label?: string | null;
  hsn_code?: string | null;
  gst_rate_bps?: number | null;
  stock_qty: number | null;
  reserved_qty: number | null;
}

const SYNONYM_FALLBACK_MAP: Record<string, string[]> = {
  chips: ["french fries", "potato"],
  "finger chips": ["french fries", "6mm", "9mm"],
  dumplings: ["momos", "momo"],
  clamshell: ["burger box", "4x4", "5x5"],
  "takeaway box": ["pizza box", "burger box", "container", "bucket"],
  cheese: ["mozzarella", "slice", "cheesy", "paneer"],
  mayo: ["mayonnaise", "dip", "spread"],
  mocktail: ["mojito", "syrup", "crush"],
  "wrapping paper": ["butter paper", "ogr", "tissue"],
  fish: ["seafood", "prawns", "fish fingers"],
  icecream: ["ice cream", "tub", "vanilla", "chocolate"],
};

async function resolveExpandedSearchTerms(
  db: D1Database,
  rawQuery?: string,
): Promise<string[]> {
  const q = rawQuery?.trim().toLowerCase() ?? "";
  if (!q) return [];
  const terms = new Set<string>([q]);

  for (const [key, canonical] of Object.entries(SYNONYM_FALLBACK_MAP)) {
    if (q.includes(key)) {
      for (const c of canonical) terms.add(c);
    }
  }

  try {
    const { results } = await db
      .prepare(`SELECT term, canonical_terms_csv FROM search_synonyms`)
      .all<{ term: string; canonical_terms_csv: string }>();
    for (const row of results ?? []) {
      if (q.includes(row.term.toLowerCase())) {
        for (const t of row.canonical_terms_csv.split(",")) {
          const clean = t.trim().toLowerCase();
          if (clean) terms.add(clean);
        }
      }
    }
  } catch {
    // Fallback map above stands
  }

  return Array.from(terms).slice(0, 6);
}

export interface CatalogQueryParams {
  q?: string;
  expandedTerms?: string[];
  fulfilment?: FulfilmentType | "ALL";
  categorySlug?: string;
  brandSlug?: string;
  tag?: CatalogTagFilter;
  availability?: CatalogAvailabilityFilter;
  minPricePaise?: number;
  maxPricePaise?: number;
  deliverableOnly?: boolean;
  pincode?: string;
  sort?: CatalogSortOption;
  page?: number;
  limit?: number;
}

function getProductSelectAndJoins(viewer: ViewerPricingContext): {
  selectCols: string;
  joinsSql: string;
  joinBindings: string[];
} {
  const baseCols = `
    p.id, p.sku, p.name, p.slug, p.fulfilment_type,
    p.category_id, c.name AS category_name, c.slug AS category_slug,
    c.fulfilment_type AS category_fulfilment_type, c.description AS category_description,
    c.image_url AS category_image_url,
    p.brand_id, b.name AS brand_name, b.slug AS brand_slug,
    b.description AS brand_description, b.is_featured AS brand_is_featured,
    p.short_description, p.description, p.specifications_json,
    p.pack_size, p.unit, p.weight_grams, p.min_order_qty, p.carton_quantity,
    p.variant_group_id, p.variant_label, p.hsn_code, p.gst_rate_bps,
    p.is_sample_placeholder, p.is_featured, p.is_best_seller, p.is_deal_of_day, p.is_new_arrival,
    p.is_temporarily_unavailable,
    pi.image_url, pi.is_placeholder,
    pp.unit_price_paise AS retail_price_paise,
    pp.promo_price_paise AS promo_price_paise,
    inv.stock_qty, inv.reserved_qty
  `;

  const baseJoins = `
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
  `;

  if (!viewer.wholesaleApproved) {
    return {
      selectCols: baseCols,
      joinsSql: baseJoins,
      joinBindings: [],
    };
  }

  // Only verified, admin-approved wholesale accounts join WHOLESALE pricing rows.
  const wholesaleCols = `,
    COALESCE(ppw_user.unit_price_paise, ppw_tier.unit_price_paise) AS wholesale_price_paise,
    COALESCE(ppw_user.promo_price_paise, ppw_tier.promo_price_paise) AS wholesale_promo_price_paise
  `;

  const wholesaleJoins = `
    LEFT JOIN product_prices ppw_tier
      ON ppw_tier.product_id = p.id
      AND ppw_tier.customer_tier = 'WHOLESALE'
      AND ppw_tier.customer_user_id IS NULL
      AND ppw_tier.min_qty = 1
      AND ppw_tier.is_active = 1
    LEFT JOIN product_prices ppw_user
      ON ppw_user.product_id = p.id
      AND ppw_user.customer_tier = 'WHOLESALE'
      AND ppw_user.customer_user_id = ?
      AND ppw_user.min_qty = 1
      AND ppw_user.is_active = 1
  `;

  return {
    selectCols: `${baseCols} ${wholesaleCols}`,
    joinsSql: `${baseJoins} ${wholesaleJoins}`,
    joinBindings: [viewer.userId ?? ""],
  };
}

function mapProductRow(
  row: ProductRow,
  viewer: ViewerPricingContext,
): CatalogPreviewItem {
  const hasRetailPrice =
    row.retail_price_paise !== null && row.retail_price_paise > 0;
  let stockStatus: CatalogPreviewItem["stockStatus"] = "PENDING_ADMIN_ENTRY";

  if (row.stock_qty !== null) {
    const available = row.stock_qty - (row.reserved_qty ?? 0);
    stockStatus =
      available > 0 && row.is_temporarily_unavailable === 0
        ? "IN_STOCK"
        : "OUT_OF_STOCK";
  }

  const base: CatalogPreviewItem = {
    id: row.id,
    sku: row.sku,
    name: row.name,
    slug: row.slug,
    fulfilmentType: row.fulfilment_type,
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    brandName: row.brand_name,
    brandSlug: row.brand_slug,
    shortDescription: row.short_description,
    packSize: row.pack_size,
    unit: row.unit,
    weightGrams: Number(row.weight_grams),
    minOrderQty: row.min_order_qty,
    cartonQuantity: row.carton_quantity,
    imageUrl: row.image_url,
    isPlaceholderAsset:
      row.is_placeholder === 1 || row.is_sample_placeholder === 1,
    isSampleListing: row.is_sample_placeholder === 1,
    isFeatured: row.is_featured === 1,
    isBestSeller: row.is_best_seller === 1,
    isDealOfDay: row.is_deal_of_day === 1,
    isNewArrival: row.is_new_arrival === 1,
    isTemporarilyUnavailable: row.is_temporarily_unavailable === 1,
    pricingStatus: hasRetailPrice ? "CONFIGURED" : "PENDING_ADMIN_ENTRY",
    retailPricePaise: hasRetailPrice ? row.retail_price_paise : null,
    promoPricePaise: hasRetailPrice ? row.promo_price_paise : null,
    variantGroupId: row.variant_group_id ?? null,
    variantLabel: row.variant_label ?? null,
    hsnCode: row.hsn_code ?? null,
    gstRateBps: Number(row.gst_rate_bps ?? 0),
    stockStatus,
  };

  if (viewer.wholesaleApproved) {
    const hasWholesalePrice =
      row.wholesale_price_paise !== undefined &&
      row.wholesale_price_paise !== null &&
      row.wholesale_price_paise > 0;
    base.wholesalePricePaise = hasWholesalePrice
      ? row.wholesale_price_paise
      : null;
    base.wholesalePromoPricePaise = hasWholesalePrice
      ? (row.wholesale_promo_price_paise ?? null)
      : null;
  }

  return base;
}

function buildCatalogFilterSql(filters: CatalogQueryParams): {
  whereClause: string;
  bindings: (string | number)[];
} {
  const conditions: string[] = ["p.is_active = 1", "p.is_sample_placeholder = 0"];
  const bindings: (string | number)[] = [];

  if (filters.fulfilment && filters.fulfilment !== "ALL") {
    conditions.push("p.fulfilment_type = ?");
    bindings.push(filters.fulfilment);
  }

  if (filters.categorySlug) {
    conditions.push("c.slug = ?");
    bindings.push(filters.categorySlug);
  }

  if (filters.brandSlug) {
    conditions.push("b.slug = ?");
    bindings.push(filters.brandSlug);
  }

  if (filters.tag === "featured") {
    conditions.push("p.is_featured = 1");
  } else if (filters.tag === "best_seller") {
    conditions.push("p.is_best_seller = 1");
  } else if (filters.tag === "deal_of_day") {
    conditions.push("p.is_deal_of_day = 1");
  } else if (filters.tag === "new_arrival") {
    conditions.push("p.is_new_arrival = 1");
  } else if (filters.tag === "offers") {
    conditions.push(
      "((pp.promo_price_paise IS NOT NULL AND pp.promo_price_paise > 0) OR EXISTS (SELECT 1 FROM product_prices ppb WHERE ppb.product_id = p.id AND ppb.customer_tier = 'RETAIL' AND ppb.customer_user_id IS NULL AND ppb.min_qty > 1 AND ppb.is_active = 1))",
    );
  }

  if (filters.availability === "in_stock") {
    conditions.push(
      "COALESCE(inv.stock_qty - inv.reserved_qty, 0) > 0 AND p.is_temporarily_unavailable = 0",
    );
  } else if (filters.availability === "priced_only") {
    conditions.push("pp.unit_price_paise IS NOT NULL AND pp.unit_price_paise > 0");
  }

  if (filters.minPricePaise !== undefined) {
    conditions.push(
      "COALESCE(pp.promo_price_paise, pp.unit_price_paise) >= ?",
    );
    bindings.push(filters.minPricePaise);
  }

  if (filters.maxPricePaise !== undefined) {
    conditions.push(
      "COALESCE(pp.promo_price_paise, pp.unit_price_paise) <= ?",
    );
    bindings.push(filters.maxPricePaise);
  }

  if (filters.q && filters.q.trim().length > 0) {
    const terms =
      filters.expandedTerms && filters.expandedTerms.length > 0
        ? filters.expandedTerms
        : [filters.q.trim()];
    const perTermClauses: string[] = [];
    for (const term of terms) {
      const pattern = `%${term}%`;
      perTermClauses.push(
        "(p.name LIKE ? OR p.short_description LIKE ? OR p.description LIKE ? OR c.name LIKE ? OR COALESCE(b.name, '') LIKE ? OR p.sku LIKE ?)",
      );
      bindings.push(pattern, pattern, pattern, pattern, pattern, pattern);
    }
    conditions.push(`(${perTermClauses.join(" OR ")})`);
  }

  return {
    whereClause: conditions.join(" AND "),
    bindings,
  };
}

function getOrderBySql(sort: CatalogSortOption | undefined): string {
  switch (sort) {
    case "newest":
      return "p.is_new_arrival DESC, p.created_at DESC, p.name ASC";
    case "price_asc":
      return "CASE WHEN COALESCE(pp.promo_price_paise, pp.unit_price_paise) IS NULL THEN 1 ELSE 0 END ASC, COALESCE(pp.promo_price_paise, pp.unit_price_paise) ASC, p.name ASC";
    case "price_desc":
      return "CASE WHEN COALESCE(pp.promo_price_paise, pp.unit_price_paise) IS NULL THEN 1 ELSE 0 END ASC, COALESCE(pp.promo_price_paise, pp.unit_price_paise) DESC, p.name ASC";
    case "name_asc":
      return "p.name ASC";
    case "popular":
    default:
      return "CASE WHEN COALESCE(inv.stock_qty - inv.reserved_qty, 0) > 0 AND COALESCE(pp.unit_price_paise, 0) > 0 AND p.is_temporarily_unavailable = 0 THEN 0 ELSE 1 END ASC, CASE WHEN COALESCE(pi.is_placeholder, 0) = 0 AND pi.image_url IS NOT NULL AND pi.image_url NOT LIKE '/assets/placeholders/%' THEN 0 ELSE 1 END ASC, p.is_best_seller DESC, p.is_featured DESC, p.created_at DESC, p.name ASC";
  }
}

async function listActiveCategoriesWithCounts(
  db: D1Database,
): Promise<CategorySummary[]> {
  const { results } = await db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.fulfilment_type, c.description, c.image_url,
              COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1 AND p.is_sample_placeholder = 0
       WHERE c.is_active = 1
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`,
    )
    .all<CategoryRow>();

  return results.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    fulfilmentType: c.fulfilment_type,
    description: c.description,
    imageUrl: c.image_url,
    productCount: Number(c.product_count ?? 0),
  }));
}

async function listActiveBrandsWithCounts(
  db: D1Database,
): Promise<BrandSummary[]> {
  const { results } = await db
    .prepare(
      `SELECT b.id, b.name, b.slug, b.description, b.is_featured,
              COUNT(p.id) AS product_count
       FROM brands b
       INNER JOIN products p ON p.brand_id = b.id AND p.is_active = 1 AND p.is_sample_placeholder = 0
       WHERE b.is_active = 1
       GROUP BY b.id
       ORDER BY b.is_featured DESC, product_count DESC, b.name ASC`,
    )
    .all<BrandRow>();

  return results.map((b) => ({
    id: b.id,
    name: b.name,
    slug: b.slug,
    description: b.description,
    isFeatured: b.is_featured === 1,
    productCount: Number(b.product_count ?? 0),
  }));
}

async function attachRetailBulkSlabs(
  db: D1Database,
  items: CatalogPreviewItem[],
): Promise<CatalogPreviewItem[]> {
  if (items.length === 0) return items;
  const ids = [...new Set(items.map((item) => item.id))];
  const placeholders = ids.map(() => "?").join(", ");
  const res = await db
    .prepare(
      `SELECT pp.product_id, pp.min_qty, pp.unit_price_paise, pp.promo_price_paise
       FROM product_prices pp
       WHERE pp.product_id IN (${placeholders})
         AND pp.customer_tier = 'RETAIL'
         AND pp.customer_user_id IS NULL
         AND pp.is_active = 1
         AND pp.unit_price_paise > 0
       ORDER BY pp.min_qty ASC`,
    )
    .bind(...ids)
    .all<{
      product_id: string;
      min_qty: number;
      unit_price_paise: number;
      promo_price_paise: number | null;
    }>();

  const rows = res?.results ?? [];
  if (rows.length === 0) return items;

  const slabsByProduct = new Map<string, WholesaleBulkSlab[]>();
  for (const r of rows) {
    const list = slabsByProduct.get(r.product_id) ?? [];
    if (!list.some((s) => s.minQty === r.min_qty)) {
      list.push({
        minQty: r.min_qty,
        unitPricePaise: r.unit_price_paise,
        promoPricePaise: r.promo_price_paise,
      });
    }
    slabsByProduct.set(r.product_id, list);
  }

  return items.map((item) => {
    const slabs = slabsByProduct.get(item.id);
    if (!slabs || slabs.length <= 1) return item;
    return { ...item, bulkSlabs: slabs };
  });
}

export async function queryCatalogItemsByIds(
  db: D1Database,
  productIds: string[],
  viewer: ViewerPricingContext = PUBLIC_RETAIL_VIEWER,
): Promise<CatalogPreviewItem[]> {
  const uniqueIds = [...new Set(productIds.filter((id) => id.trim().length > 0))];
  if (uniqueIds.length === 0) return [];

  const { selectCols, joinsSql, joinBindings } = getProductSelectAndJoins(viewer);
  const placeholders = uniqueIds.map(() => "?").join(", ");
  const { results } = await db
    .prepare(
      `SELECT ${selectCols}
       ${joinsSql}
       WHERE p.is_active = 1 AND p.id IN (${placeholders})`,
    )
    .bind(...joinBindings, ...uniqueIds)
    .all<ProductRow>();

  const byId = new Map<string, CatalogPreviewItem>();
  for (const row of results) {
    byId.set(row.id, mapProductRow(row, viewer));
  }
  const ordered = uniqueIds
    .map((id) => byId.get(id))
    .filter((item): item is CatalogPreviewItem => Boolean(item));
  return attachRetailBulkSlabs(db, ordered);
}

export async function queryCatalogPreview(
  db: D1Database,
  filters: CatalogQueryParams,
  viewer: ViewerPricingContext = PUBLIC_RETAIL_VIEWER,
): Promise<CatalogPreviewItem[]> {
  const { selectCols, joinsSql, joinBindings } = getProductSelectAndJoins(viewer);
  const { whereClause, bindings } = buildCatalogFilterSql(filters);
  const limit = Math.min(Math.max(filters.limit ?? 24, 1), 60);
  const orderBy = getOrderBySql(filters.sort);

  const sql = `
    SELECT ${selectCols}
    ${joinsSql}
    WHERE ${whereClause}
    ORDER BY ${orderBy}
    LIMIT ?
  `;

  const { results } = await db
    .prepare(sql)
    .bind(...joinBindings, ...bindings, limit)
    .all<ProductRow>();

  return attachRetailBulkSlabs(
    db,
    results.map((r) => mapProductRow(r, viewer)),
  );
}

export async function queryCatalogPage(
  db: D1Database,
  filters: CatalogQueryParams,
  viewer: ViewerPricingContext = PUBLIC_RETAIL_VIEWER,
): Promise<CatalogPageResponse> {
  const page = Math.max(filters.page ?? 1, 1);
  const limit = Math.min(Math.max(filters.limit ?? 12, 1), 48);
  const offset = (page - 1) * limit;

  const effectiveFilters: CatalogQueryParams = { ...filters };
  if (filters.q && !filters.expandedTerms) {
    effectiveFilters.expandedTerms = await resolveExpandedSearchTerms(
      db,
      filters.q,
    );
  }

  if (
    effectiveFilters.deliverableOnly &&
    effectiveFilters.pincode &&
    /^[1-9][0-9]{5}$/.test(effectiveFilters.pincode.trim())
  ) {
    const check = await checkDeliveryByPincode(
      db,
      effectiveFilters.pincode.trim(),
    ).catch(() => null);
    if (check && !check.frozen.eligible) {
      if (effectiveFilters.fulfilment === "LOCAL_FROZEN") {
        const [categories, brands] = await Promise.all([
          listActiveCategoriesWithCounts(db),
          listActiveBrandsWithCounts(db),
        ]);
        return {
          items: [],
          pagination: { page: 1, limit, total: 0, totalPages: 1 },
          facets: {
            categories,
            brands,
            fulfilmentCounts: { all: 0, packaging: 0, frozen: 0 },
          },
        };
      }
      effectiveFilters.fulfilment = "NATIONAL_PACKAGING";
    }
  }

  const { selectCols, joinsSql, joinBindings } = getProductSelectAndJoins(viewer);
  let { whereClause, bindings } = buildCatalogFilterSql(effectiveFilters);
  const orderBy = getOrderBySql(effectiveFilters.sort);

  let countRow = await db
    .prepare(
      `SELECT COUNT(*) AS total
       ${joinsSql}
       WHERE ${whereClause}`,
    )
    .bind(...joinBindings, ...bindings)
    .first<{ total: number }>();

  if (Number(countRow?.total ?? 0) === 0 && filters.q && filters.q.trim().length >= 4) {
    const prefixTokens = filters.q
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4)
      .map((w) => w.slice(0, 3))
      .slice(0, 3);
    if (prefixTokens.length > 0) {
      const relaxed = buildCatalogFilterSql({
        ...effectiveFilters,
        expandedTerms: prefixTokens,
      });
      whereClause = relaxed.whereClause;
      bindings = relaxed.bindings;
      countRow = await db
        .prepare(
          `SELECT COUNT(*) AS total
           ${joinsSql}
           WHERE ${whereClause}`,
        )
        .bind(...joinBindings, ...bindings)
        .first<{ total: number }>();
    }
  }

  const itemsSql = `
    SELECT ${selectCols}
    ${joinsSql}
    WHERE ${whereClause}
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?
  `;

  const [itemsRes, categories, brands, fulfilmentRow] = await Promise.all([
    db
      .prepare(itemsSql)
      .bind(...joinBindings, ...bindings, limit, offset)
      .all<ProductRow>(),
    listActiveCategoriesWithCounts(db),
    listActiveBrandsWithCounts(db),
    db
      .prepare(
        `SELECT
          COUNT(*) AS all_count,
          SUM(CASE WHEN fulfilment_type = 'NATIONAL_PACKAGING' THEN 1 ELSE 0 END) AS packaging_count,
          SUM(CASE WHEN fulfilment_type = 'LOCAL_FROZEN' THEN 1 ELSE 0 END) AS frozen_count
         FROM products
         WHERE is_active = 1 AND is_sample_placeholder = 0`,
      )
      .first<{
        all_count: number;
        packaging_count: number | null;
        frozen_count: number | null;
      }>(),
  ]);

  const total = Number(countRow?.total ?? 0);
  const totalPages = Math.max(Math.ceil(total / limit), 1);

  const itemsWithSlabs = await attachRetailBulkSlabs(
    db,
    itemsRes.results.map((r) => mapProductRow(r, viewer)),
  );

  return {
    items: itemsWithSlabs,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
    facets: {
      categories,
      brands,
      fulfilmentCounts: {
        all: Number(fulfilmentRow?.all_count ?? 0),
        packaging: Number(fulfilmentRow?.packaging_count ?? 0),
        frozen: Number(fulfilmentRow?.frozen_count ?? 0),
      },
    },
  };
}

function parseSpecifications(rawJson: string): Record<string, string> {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v !== null && v !== undefined) {
        clean[k] = String(v);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export async function getProductDetailBySlug(
  db: D1Database,
  slug: string,
  viewer: ViewerPricingContext = PUBLIC_RETAIL_VIEWER,
): Promise<ProductDetail | null> {
  const { selectCols, joinsSql, joinBindings } = getProductSelectAndJoins(viewer);

  const row = await db
    .prepare(
      `SELECT ${selectCols}
       ${joinsSql}
       WHERE p.slug = ? AND p.is_active = 1
       LIMIT 1`,
    )
    .bind(...joinBindings, slug)
    .first<ProductRow>();

  if (!row) return null;

  const { results: imageRows } = await db
    .prepare(
      `SELECT id, image_url, alt_text, is_primary, is_placeholder
       FROM product_images
       WHERE product_id = ?
       ORDER BY is_primary DESC, sort_order ASC`,
    )
    .bind(row.id)
    .all<{
      id: string;
      image_url: string;
      alt_text: string;
      is_primary: number;
      is_placeholder: number;
    }>();

  const { results: relatedRows } = await db
    .prepare(
      `SELECT ${selectCols}
       ${joinsSql}
       WHERE p.is_active = 1
         AND p.is_sample_placeholder = 0
         AND p.id != ?
         AND (p.category_id = ? OR p.fulfilment_type = ?)
       ORDER BY CASE WHEN p.category_id = ? THEN 0 ELSE 1 END ASC, p.is_featured DESC
       LIMIT 4`,
    )
    .bind(...joinBindings, row.id, row.category_id, row.fulfilment_type, row.category_id)
    .all<ProductRow>();

  let wholesaleSlabs: WholesaleBulkSlab[] = [];
  if (viewer.wholesaleApproved) {
    const { results: slabRows } = await db
      .prepare(
        `SELECT min_qty, unit_price_paise, promo_price_paise
         FROM product_prices
         WHERE product_id = ?
           AND customer_tier = 'WHOLESALE'
           AND (customer_user_id IS NULL OR customer_user_id = ?)
           AND is_active = 1
         ORDER BY min_qty ASC, CASE WHEN customer_user_id IS NOT NULL THEN 0 ELSE 1 END ASC`,
      )
      .bind(row.id, viewer.userId ?? "")
      .all<{
        min_qty: number;
        unit_price_paise: number;
        promo_price_paise: number | null;
      }>();

    const dedup = new Map<number, WholesaleBulkSlab>();
    for (const s of slabRows) {
      if (!dedup.has(s.min_qty)) {
        dedup.set(s.min_qty, {
          minQty: s.min_qty,
          unitPricePaise: s.unit_price_paise,
          promoPricePaise: s.promo_price_paise,
        });
      }
    }
    wholesaleSlabs = Array.from(dedup.values());
  }

  const [mappedWithSlabs, ...relatedWithSlabs] = await attachRetailBulkSlabs(
    db,
    [
      mapProductRow(row, viewer),
      ...relatedRows.map((r) => mapProductRow(r, viewer)),
    ],
  );
  const mapped = mappedWithSlabs ?? mapProductRow(row, viewer);

  let variantSiblings: ProductDetail["variants"] = [];
  if (row.variant_group_id) {
    try {
      const { results: varRows } = await db
        .prepare(
          `SELECT ${selectCols}
           ${joinsSql}
           WHERE p.variant_group_id = ? AND p.is_active = 1
           ORDER BY p.weight_grams ASC, p.name ASC`,
        )
        .bind(...joinBindings, row.variant_group_id)
        .all<ProductRow>();

      variantSiblings = (varRows ?? []).map((vr) => {
        const mv = mapProductRow(vr, viewer);
        return {
          id: mv.id,
          name: mv.name,
          slug: mv.slug,
          variantLabel: mv.variantLabel || mv.packSize,
          retailPricePaise: mv.retailPricePaise,
          promoPricePaise: mv.promoPricePaise,
          stockStatus: mv.stockStatus,
        };
      });
    } catch {
      variantSiblings = [];
    }
  }
  const images: ProductImageItem[] = imageRows.map((img) => ({
    id: img.id,
    imageUrl: img.image_url,
    altText: img.alt_text,
    isPrimary: img.is_primary === 1,
    isPlaceholder: img.is_placeholder === 1,
  }));

  const wholesaleAccess: ProductDetail["wholesaleAccess"] =
    viewer.wholesaleApproved
      ? {
          visible: true,
          unitPricePaise: mapped.wholesalePricePaise ?? null,
          promoPricePaise: mapped.wholesalePromoPricePaise ?? null,
          slabs: wholesaleSlabs,
          message:
            mapped.wholesalePricePaise !== null &&
            mapped.wholesalePricePaise !== undefined
              ? "Approved wholesale trade pricing unlocked for your business account."
              : "Your business account is approved. Trade rates for this item can be confirmed directly with our Rayachoty desk on 9347453135.",
        }
      : {
          visible: false,
          message:
            "Wholesale pricing is hidden from guests and unapproved accounts. Apply for a Wholesale Business Account to unlock trade rates.",
        };

  return {
    ...mapped,
    description: row.description,
    specifications: parseSpecifications(row.specifications_json),
    images,
    category: {
      id: row.category_id,
      name: row.category_name,
      slug: row.category_slug,
      fulfilmentType: row.category_fulfilment_type,
      description: row.category_description,
      imageUrl: row.category_image_url,
      productCount: 0,
    },
    brand:
      row.brand_id && row.brand_name && row.brand_slug
        ? {
            id: row.brand_id,
            name: row.brand_name,
            slug: row.brand_slug,
            description: row.brand_description,
            isFeatured: row.brand_is_featured === 1,
          }
        : null,
    wholesaleAccess,
    relatedItems: relatedWithSlabs,
    variants: variantSiblings,
  };
}

export async function getCategoryBySlug(
  db: D1Database,
  slug: string,
): Promise<CategorySummary | null> {
  const row = await db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.fulfilment_type, c.description, c.image_url,
              COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1 AND p.is_sample_placeholder = 0
       WHERE c.slug = ? AND c.is_active = 1
       GROUP BY c.id
       LIMIT 1`,
    )
    .bind(slug)
    .first<CategoryRow>();

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    fulfilmentType: row.fulfilment_type,
    description: row.description,
    imageUrl: row.image_url,
    productCount: Number(row.product_count ?? 0),
  };
}

export async function getSearchSuggestions(
  db: D1Database,
  rawQuery: string,
  viewer: ViewerPricingContext = PUBLIC_RETAIL_VIEWER,
): Promise<SearchSuggestionsResponse> {
  const query = rawQuery.trim();
  if (!query) {
    return { query: "", categories: [], brands: [], products: [] };
  }

  const pattern = `%${query}%`;
  const [catRows, brandRows, products] = await Promise.all([
    db
      .prepare(
      `SELECT c.id, c.name, c.slug, c.fulfilment_type, c.description, c.image_url,
              COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1 AND p.is_sample_placeholder = 0
       WHERE c.is_active = 1 AND (c.name LIKE ? OR c.description LIKE ?)
       GROUP BY c.id
       ORDER BY c.sort_order ASC
       LIMIT 4`,
      )
      .bind(pattern, pattern)
      .all<CategoryRow>(),
    db
      .prepare(
        `SELECT b.id, b.name, b.slug, b.description, b.is_featured
         FROM brands b
         WHERE b.is_active = 1
           AND b.name LIKE ?
           AND EXISTS (
             SELECT 1 FROM products p
             WHERE p.brand_id = b.id AND p.is_active = 1 AND p.is_sample_placeholder = 0
           )
         ORDER BY b.is_featured DESC, b.name ASC
         LIMIT 3`,
      )
      .bind(pattern)
      .all<BrandRow>(),
    queryCatalogPreview(db, { q: query, limit: 6 }, viewer),
  ]);

  return {
    query,
    categories: catRows.results.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      fulfilmentType: c.fulfilment_type,
      description: c.description,
      imageUrl: c.image_url,
      productCount: Number(c.product_count ?? 0),
    })),
    brands: brandRows.results.map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      description: b.description,
      isFeatured: b.is_featured === 1,
    })),
    products,
  };
}

export async function getStorefrontHome(
  db: D1Database,
  viewer: ViewerPricingContext = PUBLIC_RETAIL_VIEWER,
): Promise<StorefrontHomeResponse> {
  const [settings, merchandising] = await Promise.all([
    getDeliverySettings(db),
    getStorefrontSettings(db),
  ]);

  const [
    categories,
    brands,
    packagingPreviews,
    frozenPreviews,
    bestSellers,
    dealOfTheDay,
    newArrivals,
    specialOffers,
    countsRow,
  ] = await Promise.all([
    listActiveCategoriesWithCounts(db),
    listActiveBrandsWithCounts(db),
    queryCatalogPreview(
      db,
      { fulfilment: "NATIONAL_PACKAGING", limit: 8 },
      viewer,
    ),
    queryCatalogPreview(db, { fulfilment: "LOCAL_FROZEN", limit: 8 }, viewer),
    merchandising.showBestSellers
      ? queryCatalogPreview(db, { tag: "best_seller", limit: 12 }, viewer)
      : Promise.resolve([]),
    merchandising.showDealOfTheDay
      ? queryCatalogPreview(db, { tag: "deal_of_day", limit: 8 }, viewer)
      : Promise.resolve([]),
    queryCatalogPreview(db, { tag: "new_arrival", limit: 4 }, viewer),
    queryCatalogPreview(db, { tag: "offers", limit: 4 }, viewer),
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
    merchandising,
    categories,
    packagingPreviews,
    frozenPreviews,
    bestSellers,
    dealOfTheDay,
    newArrivals,
    specialOffers,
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
