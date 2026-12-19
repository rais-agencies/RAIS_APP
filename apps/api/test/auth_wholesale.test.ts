import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/lib/crypto";
import { getProductDetailBySlug, queryCatalogPage } from "../src/services/catalog";

function createRolePricingMockD1() {
  const executedSqls: string[] = [];

  const rowWithWholesale = {
    id: "prod-1",
    sku: "CHICKEN-001",
    name: "TRIKEN CHICKEN MOMOS (1 Packet)",
    slug: "triken-chicken-momos-1-packet",
    fulfilment_type: "LOCAL_FROZEN",
    category_id: "cat-chicken-nonveg",
    category_name: "Chicken & Non-Veg Snacks",
    category_slug: "chicken-non-veg-snacks",
    category_fulfilment_type: "LOCAL_FROZEN",
    category_description: "Frozen snacks",
    category_image_url: null,
    brand_id: "brand-triken",
    brand_name: "TRIKEN",
    brand_slug: "triken",
    brand_description: "Frozen momos",
    brand_is_featured: 1,
    short_description: "Frozen chicken momos",
    description: "Frozen chicken momos",
    specifications_json: '{"HSN Code":"02071400"}',
    pack_size: "500g",
    unit: "Packet",
    weight_grams: 500,
    min_order_qty: 1,
    carton_quantity: 20,
    image_url: "https://rais-agencies-rct.github.io/assets/products/triken_chicken_momos_pack.jpg",
    is_placeholder: 0,
    is_sample_placeholder: 0,
    is_featured: 1,
    is_best_seller: 1,
    is_new_arrival: 0,
    is_temporarily_unavailable: 0,
    retail_price_paise: 14000,
    promo_price_paise: null,
    wholesale_price_paise: 11200,
    wholesale_promo_price_paise: null,
    stock_qty: 20,
    reserved_qty: 0,
  };

  const db = {
    prepare(sql: string) {
      executedSqls.push(sql);
      const stmt = {
        bind() {
          return stmt;
        },
        async first<T>() {
          if (sql.includes("COUNT(*) AS total")) return { total: 1 } as T;
          if (sql.includes("COUNT(*) AS all_count")) {
            return { all_count: 1, packaging_count: 0, frozen_count: 1 } as T;
          }
          if (sql.includes("WHERE p.slug = ?")) {
            return rowWithWholesale as T;
          }
          return null;
        },
        async all<T>() {
          if (sql.includes("FROM product_prices")) {
            return {
              results: [
                { min_qty: 1, unit_price_paise: 11200, promo_price_paise: null },
                { min_qty: 10, unit_price_paise: 10500, promo_price_paise: null },
              ] as T[],
              success: true,
              meta: {} as D1Meta,
            };
          }
          if (sql.includes("FROM product_images")) {
            return {
              results: [
                {
                  id: "img-1",
                  image_url: rowWithWholesale.image_url,
                  alt_text: rowWithWholesale.name,
                  is_primary: 1,
                  is_placeholder: 0,
                },
              ] as T[],
              success: true,
              meta: {} as D1Meta,
            };
          }
          if (sql.includes("FROM products p")) {
            return {
              results: [rowWithWholesale] as T[],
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

describe("Stage 3 PBKDF2 password hashing & role-gated pricing", () => {
  it("hashes and verifies passwords with unique random salts", async () => {
    const h1 = await hashPassword("RaisTestPass!2026");
    const h2 = await hashPassword("RaisTestPass!2026");
    expect(h1).not.toBe(h2);
    expect(h1.startsWith("pbkdf2_sha256$100000$")).toBe(true);
    expect(await verifyPassword("RaisTestPass!2026", h1)).toBe(true);
    expect(await verifyPassword("WrongPass!", h1)).toBe(false);
  });

  it("hides wholesale prices from guests and unapproved retail accounts", async () => {
    const { db, executedSqls } = createRolePricingMockD1();
    const guestPage = await queryCatalogPage(
      db,
      { page: 1, limit: 12 },
      { wholesaleApproved: false, userId: null },
    );

    expect(guestPage.items[0]?.retailPricePaise).toBe(14000);
    expect(guestPage.items[0]?.wholesalePricePaise).toBeUndefined();

    const guestDetail = await getProductDetailBySlug(
      db,
      "triken-chicken-momos-1-packet",
      { wholesaleApproved: false, userId: null },
    );
    expect(guestDetail?.wholesaleAccess.visible).toBe(false);
    expect(guestDetail?.wholesaleAccess.unitPricePaise).toBeUndefined();

    const productQueries = executedSqls.filter((s) => s.includes("FROM products p"));
    for (const q of productQueries) {
      expect(q).not.toContain("WHOLESALE");
    }
  });

  it("reveals wholesale pricing and bulk slabs only when wholesaleApproved is true", async () => {
    const { db } = createRolePricingMockD1();
    const b2bPage = await queryCatalogPage(
      db,
      { page: 1, limit: 12 },
      { wholesaleApproved: true, userId: "usr_123" },
    );

    expect(b2bPage.items[0]?.wholesalePricePaise).toBe(11200);

    const b2bDetail = await getProductDetailBySlug(
      db,
      "triken-chicken-momos-1-packet",
      { wholesaleApproved: true, userId: "usr_123" },
    );
    expect(b2bDetail?.wholesaleAccess.visible).toBe(true);
    expect(b2bDetail?.wholesaleAccess.unitPricePaise).toBe(11200);
    expect(b2bDetail?.wholesaleAccess.slabs).toHaveLength(2);
  });
});
