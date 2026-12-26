import { describe, expect, it } from "vitest";
import {
  getProductDetailBySlug,
  getStorefrontHome,
  queryCatalogPage,
} from "../src/services/catalog";

function createCatalogMockD1() {
  const executedSqls: string[] = [];

  const sampleProductRow = {
    id: "prod-1",
    sku: "PKG-001",
    name: "Sample 10-Inch Pizza Box",
    slug: "sample-10-inch-pizza-box",
    fulfilment_type: "NATIONAL_PACKAGING",
    category_id: "cat-1",
    category_name: "Pizza Boxes",
    category_slug: "pizza-boxes",
    category_fulfilment_type: "NATIONAL_PACKAGING",
    category_description: "Corrugated boxes",
    category_image_url: "/assets/placeholders/packaging-pizza.svg",
    brand_id: "brand-1",
    brand_name: "RAIS Packaging Line (Sample Slot)",
    brand_slug: "rais-packaging-sample",
    brand_description: "Sample brand slot",
    brand_is_featured: 1,
    short_description: "Sample packaging box",
    description: "Detailed packaging description",
    specifications_json: '{"Material":"Kraft","Fulfilment":"Pan-India"}',
    pack_size: "50 Boxes",
    unit: "Pack",
    weight_grams: 2400,
    min_order_qty: 1,
    carton_quantity: 200,
    image_url: "/assets/placeholders/packaging-pizza.svg",
    is_placeholder: 1,
    is_sample_placeholder: 1,
    is_featured: 1,
    is_best_seller: 1,
    is_new_arrival: 0,
    is_temporarily_unavailable: 0,
    retail_price_paise: null,
    promo_price_paise: null,
    stock_qty: null,
    reserved_qty: null,
  };

  const db = {
    prepare(sql: string) {
      executedSqls.push(sql);
      const stmt = {
        bind() {
          return stmt;
        },
        async first<T>() {
          if (sql.includes("COUNT(*) AS total")) {
            return { total: 1 } as T;
          }
          if (sql.includes("COUNT(*) AS all_count")) {
            return {
              all_count: 10,
              packaging_count: 5,
              frozen_count: 5,
            } as T;
          }
          if (sql.includes("WHERE p.slug = ?")) {
            return sampleProductRow as T;
          }
          return null;
        },
        async all<T>() {
          if (sql.includes("FROM product_images")) {
            return {
              results: [
                {
                  id: "img-1",
                  image_url: "/assets/placeholders/packaging-pizza.svg",
                  alt_text: "Primary image",
                  is_primary: 1,
                  is_placeholder: 1,
                },
                {
                  id: "img-2",
                  image_url: "/assets/placeholders/packaging-spec-view.svg",
                  alt_text: "Spec image",
                  is_primary: 0,
                  is_placeholder: 1,
                },
              ] as T[],
              success: true,
              meta: {} as D1Meta,
            };
          }
          if (sql.includes("FROM categories c")) {
            return {
              results: [
                {
                  id: "cat-1",
                  name: "Pizza Boxes",
                  slug: "pizza-boxes",
                  fulfilment_type: "NATIONAL_PACKAGING",
                  description: "Corrugated boxes",
                  image_url: "/assets/placeholders/packaging-pizza.svg",
                  product_count: 1,
                },
              ] as T[],
              success: true,
              meta: {} as D1Meta,
            };
          }
          if (sql.includes("FROM brands b")) {
            return {
              results: [
                {
                  id: "brand-1",
                  name: "RAIS Packaging Line (Sample Slot)",
                  slug: "rais-packaging-sample",
                  description: "Sample brand slot",
                  is_featured: 1,
                  product_count: 1,
                },
              ] as T[],
              success: true,
              meta: {} as D1Meta,
            };
          }
          if (sql.includes("FROM products p")) {
            return {
              results: [sampleProductRow] as T[],
              success: true,
              meta: {} as D1Meta,
            };
          }
          return { results: [] as T[], success: true, meta: {} as D1Meta };
        },
      };
      return stmt as unknown as D1PreparedStatement;
    },
  } as unknown as D1Database;

  return { db, executedSqls };
}

describe("Stage 2 catalog queries & wholesale isolation", () => {
  it("strictly scopes public catalog queries to RETAIL prices only", async () => {
    const { db, executedSqls } = createCatalogMockD1();
    const page = await queryCatalogPage(db, { page: 1, limit: 12 });

    expect(page.items).toHaveLength(1);
    expect(page.pagination.total).toBe(1);
    expect(page.facets.fulfilmentCounts.all).toBe(10);

    const productSqls = executedSqls.filter((s) => s.includes("product_prices"));
    expect(productSqls.length).toBeGreaterThan(0);
    for (const sql of productSqls) {
      expect(sql).toContain("pp.customer_tier = 'RETAIL'");
      expect(sql).not.toContain("'WHOLESALE'");
    }
  });

  it("loads multi-image gallery, parsed specifications, and wholesale lock message on product detail", async () => {
    const { db } = createCatalogMockD1();
    const detail = await getProductDetailBySlug(db, "sample-10-inch-pizza-box");

    expect(detail).not.toBeNull();
    expect(detail?.images).toHaveLength(2);
    expect(detail?.specifications).toEqual({
      Material: "Kraft",
      Fulfilment: "Pan-India",
    });
    expect(detail?.wholesaleAccess.visible).toBe(false);
    expect(detail?.pricingStatus).toBe("PENDING_ADMIN_ENTRY");
  });

  it("attaches sorted retail bulkSlabs when multiple pack slabs exist", async () => {
    const db = {
      prepare(sql: string) {
        const stmt = {
          bind() {
            return stmt;
          },
          async first<T>() {
            if (sql.includes("COUNT(*) AS total")) return { total: 1 } as T;
            if (sql.includes("COUNT(*) AS all_count")) {
              return { all_count: 1, packaging_count: 0, frozen_count: 1 } as T;
            }
            return null;
          },
          async all<T>() {
            if (sql.includes("FROM product_prices pp")) {
              return {
                results: [
                  {
                    product_id: "prod-fries-1",
                    min_qty: 1,
                    unit_price_paise: 20500,
                    promo_price_paise: null,
                  },
                  {
                    product_id: "prod-fries-1",
                    min_qty: 5,
                    unit_price_paise: 19900,
                    promo_price_paise: null,
                  },
                ] as T[],
                success: true,
                meta: {} as D1Meta,
              };
            }
            if (sql.includes("FROM products p")) {
              return {
                results: [
                  {
                    id: "prod-fries-1",
                    sku: "VEG-001",
                    name: "Amul French Fries 9mm (2.5 KG)",
                    slug: "amul-french-fries-9mm-2-5-kg",
                    fulfilment_type: "LOCAL_FROZEN",
                    category_id: "cat-french-fries",
                    category_name: "French Fries",
                    category_slug: "french-fries",
                    category_fulfilment_type: "LOCAL_FROZEN",
                    category_description: "Fries",
                    category_image_url: null,
                    brand_id: "brand-amul",
                    brand_name: "Amul",
                    brand_slug: "amul",
                    brand_description: null,
                    brand_is_featured: 1,
                    short_description: "9mm fries",
                    description: "9mm fries",
                    specifications_json: "{}",
                    pack_size: "2.5 KG",
                    unit: "Bag",
                    weight_grams: 2500,
                    min_order_qty: 1,
                    carton_quantity: 4,
                    image_url: null,
                    is_placeholder: 0,
                    is_sample_placeholder: 0,
                    is_featured: 1,
                    is_best_seller: 1,
                    is_new_arrival: 0,
                    is_temporarily_unavailable: 0,
                    retail_price_paise: 20500,
                    promo_price_paise: null,
                    stock_qty: 20,
                    reserved_qty: 0,
                  },
                ] as T[],
                success: true,
                meta: {} as D1Meta,
              };
            }
            return { results: [] as T[], success: true, meta: {} as D1Meta };
          },
        };
        return stmt as unknown as D1PreparedStatement;
      },
    } as unknown as D1Database;

    const page = await queryCatalogPage(db, { page: 1, limit: 12 });
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.bulkSlabs).toEqual([
      { minQty: 1, unitPricePaise: 20500, promoPricePaise: null },
      { minQty: 5, unitPricePaise: 19900, promoPricePaise: null },
    ]);
  });

  it("filters deal_of_day tag cleanly and honors show_best_sellers / show_deal_of_the_day in getStorefrontHome", async () => {
    const { db: baseDb, executedSqls } = createCatalogMockD1();
    await queryCatalogPage(baseDb, { tag: "deal_of_day", page: 1, limit: 8 });
    expect(executedSqls.some((s) => s.includes("p.is_deal_of_day = 1"))).toBe(true);

    const homeQueries: string[] = [];
    const customHomeDb = {
      prepare(sql: string) {
        homeQueries.push(sql);
        const stmt = {
          bind() {
            return stmt;
          },
          async first<T>() {
            if (sql.includes("FROM delivery_settings")) {
              return {
                origin_name: "RAIS Agencies",
                origin_address: "Rayachoty",
                origin_pincode: "516269",
                frozen_radius_km: 50,
                frozen_temporarily_paused: 0,
              } as T;
            }
            if (sql.includes("FROM storefront_settings")) {
              return {
                show_best_sellers: 0,
                best_sellers_title: "Top Movers",
                show_deal_of_the_day: 1,
                deal_of_day_title: "Flash Trade Deal",
                deal_of_day_subtitle: "Fresh margin cuts",
                deal_of_day_badge: "TODAY ONLY",
                deal_of_day_valid_until: "Today 9 PM",
                updated_at: "2026-12-26T10:00:00Z",
              } as T;
            }
            return {
              verified_pincodes: 23,
              configured_products: 100,
              sample_previews: 0,
            } as T;
          },
          async all<T>() {
            return { results: [] as T[], success: true, meta: {} as D1Meta };
          },
        };
        return stmt as unknown as D1PreparedStatement;
      },
    } as unknown as D1Database;

    const home = await getStorefrontHome(customHomeDb);
    expect(home.merchandising).toMatchObject({
      showBestSellers: false,
      bestSellersTitle: "Top Movers",
      showDealOfTheDay: true,
      dealOfDayTitle: "Flash Trade Deal",
      dealOfDayBadge: "TODAY ONLY",
      dealOfDayValidUntil: "Today 9 PM",
    });
    expect(home.bestSellers).toEqual([]);
    expect(homeQueries.some((q) => q.includes("p.is_best_seller = 1"))).toBe(false);
    expect(homeQueries.some((q) => q.includes("p.is_deal_of_day = 1"))).toBe(true);
  });
});
