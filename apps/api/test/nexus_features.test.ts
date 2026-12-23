import { describe, expect, it } from "vitest";
import { calculateIncludedGstPaise, splitGstComponentsPaise } from "@rais/shared";
import app from "../src/index";
import { runGroundedAssistantChat } from "../src/services/assistant";
import { queryCatalogPage } from "../src/services/catalog";

describe("NEXUS v2 extensions: GST, Search Synonyms, Grounded AI & RBAC", () => {
  it("computes inclusive GST split accurately for intra-state AP vs interstate", () => {
    // ₹118.00 gross at 18% (1800 bps) -> ₹100.00 taxable + ₹18.00 GST
    expect(calculateIncludedGstPaise(11800, 1800)).toBe(1800);

    const apSplit = splitGstComponentsPaise({
      grossPaise: 11800,
      gstRateBps: 1800,
      isInterState: false,
    });
    expect(apSplit).toEqual({
      taxablePaise: 10000,
      taxPaise: 1800,
      cgstPaise: 900,
      sgstPaise: 900,
      igstPaise: 0,
    });

    const kaSplit = splitGstComponentsPaise({
      grossPaise: 11800,
      gstRateBps: 1800,
      isInterState: true,
    });
    expect(kaSplit).toEqual({
      taxablePaise: 10000,
      taxPaise: 1800,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 1800,
    });
  });

  it("expands customer synonym phrasing ('finger chips') into canonical catalog searches", async () => {
    const executedBindings: unknown[][] = [];
    const db = {
      prepare(sql: string) {
        const stmt = {
          bind(...args: unknown[]) {
            if (sql.includes("FROM products p")) {
              executedBindings.push(args);
            }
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
            return { results: [] as T[], success: true, meta: {} as D1Meta };
          },
        };
        return stmt as unknown as D1PreparedStatement;
      },
    } as unknown as D1Database;

    await queryCatalogPage(db, { q: "finger chips" });
    const flatBindings = executedBindings.flat().map(String);
    expect(flatBindings.some((b) => b.includes("french fries"))).toBe(true);
    expect(flatBindings.some((b) => b.includes("9mm"))).toBe(true);
  });

  it("filters out 50 km frozen items in AI Assistant responses when active PIN is Tirupati (517501)", async () => {
    const mockDb = {
      prepare(sql: string) {
        const stmt = {
          bind() {
            return stmt;
          },
          async first<T>() {
            if (sql.includes("FROM delivery_settings")) {
              return {
                id: 1,
                origin_name: "RAIS Agencies",
                origin_address: "Rayachoty",
                origin_pincode: "516269",
                origin_lat: 14.0583,
                origin_lng: 78.7517,
                frozen_radius_km: 50,
                frozen_base_charge_paise: 4000,
                frozen_free_above_paise: 150000,
                frozen_eta_text: "Same day",
                frozen_temporarily_paused: 0,
              } as T;
            }
            if (sql.includes("FROM pincode_directory")) {
              return {
                pincode: "517501",
                city: "Tirupati",
                district: "Tirupati",
                state: "Andhra Pradesh",
                zone_code: "LOCAL_AP_TG",
                latitude: 13.6355,
                longitude: 79.4199,
                packaging_serviceable: 1,
                cod_available: 1,
              } as T;
            }
            if (sql.includes("FROM shipping_rules")) {
              return {
                base_charge_paise: 6000,
                per_extra_500g_paise: 1800,
                free_above_paise: 250000,
                estimated_days_min: 1,
                estimated_days_max: 3,
              } as T;
            }
            if (sql.includes("COUNT(*) AS total")) return { total: 1 } as T;
            if (sql.includes("COUNT(*) AS all_count")) {
              return { all_count: 1, packaging_count: 0, frozen_count: 1 } as T;
            }
            return null;
          },
          async all<T>() {
            if (sql.includes("FROM products p")) {
              return {
                results: [
                  {
                    id: "prod-veg-001",
                    sku: "VEG-001",
                    name: "AMUL FRENCH FRIES 9MM (2.5 KG)",
                    slug: "amul-french-fries",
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
                    short_description: "Fries",
                    description: "Fries",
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
                    retail_price_paise: 28500,
                    promo_price_paise: null,
                    stock_qty: 10,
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

    const reply = await runGroundedAssistantChat(
      { DB: mockDb },
      {
        message: "Find french fries for 517501",
        pincode: "517501",
        viewer: { wholesaleApproved: false, userId: null },
      },
    );

    expect(reply.pincodeEvaluated).toBe("517501");
    expect(reply.frozenEligible).toBe(false);
    expect(reply.items).toHaveLength(0);
    expect(reply.reply).toContain("restricted within 50 km");
  });

  it("blocks ORDER_STAFF from creating promotions while allowing returns viewing", async () => {
    const orderStaffDb = {
      prepare(sql: string) {
        const stmt = {
          bind() {
            return stmt;
          },
          async first() {
            if (sql.includes("FROM sessions s")) {
              return {
                session_id: "ses_staff",
                expires_at: "2099-01-01T00:00:00.000Z",
                user_id: "usr_staff_1",
                email: "staff@rais.local",
                phone: null,
                role: "ADMIN",
                account_type: "RETAIL",
                status: "ACTIVE",
                full_name: "Order Staff",
                preferred_language: "en",
                admin_role: "OPERATIONS",
                admin_is_active: 1,
                admin_permissions_json: '{"staffScope":"ORDER_STAFF"}',
              };
            }
            return null;
          },
          async all() {
            return { results: [], success: true, meta: {} };
          },
        };
        return stmt as unknown as D1PreparedStatement;
      },
    } as unknown as D1Database;

    const promoReq = new Request("http://localhost/api/v1/admin/promotions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer a_sufficiently_long_session_token_99999",
      },
      body: JSON.stringify({ title: "Test Promo", subtitle: "Test sub" }),
    });
    const promoRes = await app.fetch(promoReq, { DB: orderStaffDb });
    expect(promoRes.status).toBe(403);

    const retReq = new Request("http://localhost/api/v1/admin/returns", {
      headers: {
        Authorization: "Bearer a_sufficiently_long_session_token_99999",
      },
    });
    const retRes = await app.fetch(retReq, { DB: orderStaffDb });
    expect(retRes.status).toBe(200);
  });
});
