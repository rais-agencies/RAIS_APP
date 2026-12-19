import { describe, expect, it } from "vitest";
import { getProductDetailBySlug, queryCatalogPage } from "../src/services/catalog";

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
});
