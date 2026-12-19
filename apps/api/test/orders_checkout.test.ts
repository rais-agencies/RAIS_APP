import { describe, expect, it } from "vitest";
import app from "../src/index";
import { validateAndCalculateCoupon } from "../src/services/cart";
import { createOrderFromCart } from "../src/services/orders";
import type { AuthContext } from "../src/types";

function createCheckoutTestEnv(options?: {
  frozenPaused?: boolean;
  wholesaleApproved?: boolean;
}) {
  const insertedRecords: Array<{ table: string; sql: string; args: unknown[] }> = [];

  const testAuth: AuthContext = {
    sessionId: "ses_test",
    user: {
      id: "usr_test",
      email: "buyer@example.com",
      phone: "9876543210",
      fullName: "Test Buyer",
      preferredLanguage: "en",
      role: "CUSTOMER",
      accountType: options?.wholesaleApproved ? "WHOLESALE" : "RETAIL",
      status: "ACTIVE",
      wholesaleApproved: Boolean(options?.wholesaleApproved),
    },
    isAdminActive: false,
    adminRole: null,
    wholesaleApplication: null,
  };

  const addresses: Record<string, any> = {
    adr_rayachoty: {
      label: "Shop",
      recipient_name: "Test Buyer",
      phone: "9876543210",
      line1: "Sundupalli Road",
      line2: null,
      landmark: null,
      city: "Rayachoty",
      district: "Annamayya",
      state: "Andhra Pradesh",
      pincode: "516269",
      latitude: 14.0583,
      longitude: 78.7517,
    },
    adr_tirupati: {
      label: "Branch",
      recipient_name: "Test Buyer",
      phone: "9876543210",
      line1: "MG Road",
      line2: null,
      landmark: null,
      city: "Tirupati",
      district: "Tirupati",
      state: "Andhra Pradesh",
      pincode: "517501",
      latitude: 13.6355,
      longitude: 79.4199,
    },
  };

  const cartItems = [
    {
      cart_item_id: "ci_1",
      product_id: "prod-qa-pkg-fixture",
      quantity: 2,
      sku: "TEST-PKG-001",
      name: "[QA Test Fixture] Pan-India Packaging Test Carton",
      slug: "qa-test-packaging-carton",
      fulfilment_type: "NATIONAL_PACKAGING",
      pack_size: "100 Nos",
      unit: "Bundle",
      weight_grams: 1200,
      min_order_qty: 1,
      is_temporarily_unavailable: 0,
      is_active: 1,
      is_sample_placeholder: 1,
      image_url: null,
      stock_qty: 50,
      reserved_qty: 0,
    },
    {
      cart_item_id: "ci_2",
      product_id: "prod-qa-frz-fixture",
      quantity: 1,
      sku: "TEST-FRZ-001",
      name: "[QA Test Fixture] 50 km Frozen Test Pack",
      slug: "qa-test-frozen-pack",
      fulfilment_type: "LOCAL_FROZEN",
      pack_size: "1 KG",
      unit: "Pack",
      weight_grams: 1000,
      min_order_qty: 1,
      is_temporarily_unavailable: 0,
      is_active: 1,
      is_sample_placeholder: 1,
      image_url: null,
      stock_qty: 50,
      reserved_qty: 0,
    },
  ];

  let createdOrderRow: any = null;
  let createdOrderItems: any[] = [];
  let createdFulfilments: any[] = [];

  const db = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          args = values;
          return stmt;
        },
        async first<T>() {
          if (sql.includes("FROM orders WHERE user_id = ? AND idempotency_key = ?")) {
            return null;
          }
          if (sql.includes("FROM addresses")) {
            return (addresses[String(args[0])] ?? null) as T | null;
          }
          if (sql.includes("FROM carts WHERE user_id = ?")) {
            return { id: "crt_test" } as T;
          }
          if (sql.includes("FROM delivery_settings")) {
            return {
              origin_name: "RAIS Agencies, Rayachoty",
              origin_address: "Sundupalli Road, Rayachoty",
              origin_pincode: "516269",
              origin_lat: 14.0583,
              origin_lng: 78.7517,
              frozen_radius_km: 50,
              frozen_base_charge_paise: 4000,
              frozen_free_above_paise: 150000,
              frozen_eta_text: "Same-day local slot",
              frozen_temporarily_paused: options?.frozenPaused ? 1 : 0,
            } as T;
          }
          if (sql.includes("FROM pincode_directory")) {
            const pin = String(args[0]);
            if (pin === "516269") {
              return {
                pincode: "516269",
                city: "Rayachoty",
                district: "Annamayya",
                state: "Andhra Pradesh",
                zone_code: "LOCAL_AP_TG",
                latitude: 14.0583,
                longitude: 78.7517,
                packaging_serviceable: 1,
                cod_available: 1,
              } as T;
            }
            if (pin === "517501") {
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
            return null;
          }
          if (sql.includes("FROM shipping_rules")) {
            return {
              id: "sr-ap-tg",
              name: "AP & Telangana",
              zone_code: "LOCAL_AP_TG",
              base_charge_paise: 6000,
              per_extra_500g_paise: 1800,
              free_above_paise: 250000,
              estimated_days_min: 1,
              estimated_days_max: 3,
            } as T;
          }
          if (sql.includes("FROM product_prices")) {
            const prodId = String(args[0]);
            const isWholesaleQuery = sql.includes("customer_tier = 'WHOLESALE'");
            if (prodId === "prod-qa-pkg-fixture") {
              return {
                unit_price_paise: isWholesaleQuery ? 36000 : 45000,
                promo_price_paise: null,
              } as T;
            }
            if (prodId === "prod-qa-frz-fixture") {
              return {
                unit_price_paise: isWholesaleQuery ? 20000 : 25000,
                promo_price_paise: null,
              } as T;
            }
            return null;
          }
          if (sql.includes("FROM coupons")) {
            if (String(args[0]) === "TEST10") {
              return {
                id: "cpn-qa-test10",
                code: "TEST10",
                description: "10% off",
                discount_type: "PERCENT",
                discount_value: 10,
                min_order_paise: 20000,
                max_discount_paise: 15000,
                eligible_tier: "ALL",
                usage_limit: 1000,
                used_count: 0,
                starts_at: null,
                ends_at: null,
                is_active: 1,
              } as T;
            }
            return null;
          }
          if (sql.includes("SELECT COUNT(*) AS cnt FROM cart_items")) {
            return { cnt: 0 } as T;
          }
          if (sql.includes("SELECT * FROM orders WHERE id = ?")) {
            return createdOrderRow as T;
          }
          if (sql.includes("FROM payments WHERE order_id = ?")) {
            return {
              id: "pay_1",
              provider: createdOrderRow?.payment_method ?? "COD",
              amount_paise: createdOrderRow?.total_paise ?? 0,
              status: "INITIATED",
              signature_verified: 0,
            } as T;
          }
          return null;
        },
        async all<T>() {
          if (sql.includes("FROM cart_items ci")) {
            return { results: cartItems as T[], success: true, meta: {} as D1Meta };
          }
          if (sql.includes("SELECT * FROM order_items WHERE order_id = ?")) {
            return { results: createdOrderItems as T[], success: true, meta: {} as D1Meta };
          }
          if (sql.includes("FROM fulfilments f")) {
            return { results: createdFulfilments as T[], success: true, meta: {} as D1Meta };
          }
          return { results: [] as T[], success: true, meta: {} as D1Meta };
        },
        async run() {
          if (sql.includes("INSERT INTO orders")) {
            createdOrderRow = {
              id: args[0],
              order_number: args[1],
              user_id: args[3],
              customer_tier: args[4],
              status: "PENDING",
              payment_status: args[5],
              payment_method: args[6],
              subtotal_paise: args[7],
              discount_paise: args[8],
              shipping_paise: args[9],
              tax_paise: args[10],
              total_paise: args[11],
              coupon_code: args[12],
              shipping_address_snapshot_json: args[13],
              notes: args[14],
              created_at: new Date().toISOString(),
            };
          } else if (sql.includes("INSERT INTO order_items")) {
            createdOrderItems.push({
              id: args[0],
              product_id: args[2],
              fulfilment_type: args[3],
              product_name_snapshot: args[4],
              sku_snapshot: args[5],
              pack_size_snapshot: args[6],
              unit_snapshot: args[7],
              quantity: args[8],
              unit_price_paise: args[9],
              discount_paise: 0,
              line_total_paise: args[10],
            });
          } else if (sql.includes("INSERT INTO fulfilments")) {
            const fType = sql.includes("'NATIONAL_PACKAGING'")
              ? "NATIONAL_PACKAGING"
              : "LOCAL_FROZEN";
            createdFulfilments.push({
              id: args[0],
              fulfilment_type: fType,
              status: "PENDING",
              delivery_charge_paise: args[2],
              estimated_delivery_text: args[3],
              shipment_status: fType === "NATIONAL_PACKAGING" ? "PENDING" : null,
              local_status: fType === "LOCAL_FROZEN" ? "PENDING" : null,
              distance_km: 0,
            });
          }
          insertedRecords.push({ table: sql.slice(0, 40), sql, args });
          return { success: true, meta: { changes: 1 } as D1Meta, results: [] };
        },
      };
      return stmt as unknown as D1PreparedStatement;
    },
    async batch(stmts: D1PreparedStatement[]) {
      const results = [];
      for (const s of stmts) {
        results.push(await (s as any).run());
      }
      return results;
    },
  } as unknown as D1Database;

  return { db, testAuth, insertedRecords };
}

describe("Stage 4 checkout, mixed-cart fulfilment & payment security", () => {
  it("validates coupon percentage discount with max cap", async () => {
    const { db } = createCheckoutTestEnv();
    const res = await validateAndCalculateCoupon(db, "test10", 200000, "RETAIL");
    // 10% of 200000 = 20000, capped at 15000
    expect(res.error).toBeNull();
    expect(res.applied?.discountPaise).toBe(15000);
  });

  it("rejects mixed cart containing frozen item outside 50 km (Tirupati 517501)", async () => {
    const { db, testAuth } = createCheckoutTestEnv();
    await expect(
      createOrderFromCart(db, {
        auth: testAuth,
        addressInput: { addressId: "adr_tirupati" },
        paymentMethod: "COD",
        checkoutPackagingOnly: false,
        idempotencyKey: "idem-outside-50km-1",
        ipHash: null,
      }),
    ).rejects.toThrow(/outside the 50 km cold-chain radius/i);
  });

  it("allows packaging-only checkout outside 50 km while excluding frozen items", async () => {
    const { db, testAuth } = createCheckoutTestEnv();
    const { order } = await createOrderFromCart(db, {
      auth: testAuth,
      addressInput: { addressId: "adr_tirupati" },
      paymentMethod: "COD",
      couponCode: "TEST10",
      checkoutPackagingOnly: true,
      idempotencyKey: "idem-pkg-only-1",
      ipHash: null,
    });

    // Only 2x packaging fixture (2 * 45000 = 90000) should be included
    expect(order.subtotalPaise).toBe(90000);
    expect(order.discountPaise).toBe(9000); // 10% of 90000
    expect(order.fulfilmentTypes).toEqual(["NATIONAL_PACKAGING"]);
    expect(order.fulfilments).toHaveLength(1);
    expect(order.paymentStatus).toBe("PENDING");
  });

  it("splits mixed cart into 2 separate fulfilments inside 50 km (Rayachoty 516269)", async () => {
    const { db, testAuth } = createCheckoutTestEnv();
    const { order } = await createOrderFromCart(db, {
      auth: testAuth,
      addressInput: { addressId: "adr_rayachoty" },
      paymentMethod: "MANUAL_TEST",
      checkoutPackagingOnly: false,
      idempotencyKey: "idem-mixed-516269-1",
      ipHash: null,
    });

    // 2 * 45000 + 1 * 25000 = 115000; packaging 2400g shipping = 6000 + 3*1800 = 11400; frozen = 4000
    expect(order.subtotalPaise).toBe(115000);
    expect(order.shippingPaise).toBe(15400);
    expect(order.totalPaise).toBe(130400);
    expect(order.fulfilments).toHaveLength(2);
    expect(order.fulfilmentTypes).toEqual(
      expect.arrayContaining(["NATIONAL_PACKAGING", "LOCAL_FROZEN"]),
    );
    expect(order.paymentStatus).toBe("AWAITING_CONFIRMATION");
  });

  it("prevents customers from self-marking COD or MANUAL_TEST payments as PAID", async () => {
    const mockDb = {
      prepare() {
        return {
          bind() {
            return this;
          },
          async first() {
            return {
              session_id: "ses_1",
              expires_at: "2099-01-01T00:00:00.000Z",
              user_id: "usr_1",
              email: "u@example.com",
              phone: null,
              role: "CUSTOMER",
              account_type: "RETAIL",
              status: "ACTIVE",
              full_name: "User",
              preferred_language: "en",
              admin_role: null,
              admin_is_active: null,
            };
          },
        };
      },
    } as unknown as D1Database;

    const req = new Request("http://localhost/api/v1/payments/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer a_sufficiently_long_session_token_12345",
      },
      body: JSON.stringify({ orderId: "ord_123", provider: "MANUAL_TEST" }),
    });

    const res = await app.fetch(req, { DB: mockDb });
    expect(res.status).toBe(403);
  });
});
