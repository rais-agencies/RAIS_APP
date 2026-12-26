import { describe, expect, it } from "vitest";
import app from "../src/index";
import { buildCsvDocument, escapeCsvCell, parseCsvRecords } from "../src/lib/csv";

function createAdminMockD1(options?: { role?: "ADMIN" | "CUSTOMER" }) {
  const executedSqls: Array<{ sql: string; args: unknown[] }> = [];
  const role = options?.role ?? "ADMIN";

  const makeStmt = (sql: string, args: unknown[] = []) => ({
    bind(...boundArgs: unknown[]) {
      return makeStmt(sql, boundArgs);
    },
    async first<T>() {
      executedSqls.push({ sql, args });

      // Session lookup in requireSession / attachSession
      if (sql.includes("FROM sessions s") && sql.includes("INNER JOIN users u")) {
        return {
          session_id: "ses_admin_1",
          expires_at: "2099-01-01T00:00:00.000Z",
          user_id: role === "ADMIN" ? "usr_admin_1" : "usr_cust_1",
          email: role === "ADMIN" ? "admin@raisagencies.local" : "cust@example.com",
          phone: "9347453135",
          role,
          account_type: "RETAIL",
          status: "ACTIVE",
          full_name: role === "ADMIN" ? "RAIS Admin" : "Retail User",
          preferred_language: "en",
          admin_role: role === "ADMIN" ? "SUPER_ADMIN" : null,
          admin_is_active: role === "ADMIN" ? 1 : null,
        } as T;
      }

      // Dashboard aggregates
      if (sql.includes("AS total_orders") && sql.includes("FROM orders")) {
        return {
          total_orders: 12,
          total_sales_paise: 1540000,
          retail_orders: 9,
          wholesale_orders: 3,
          pending_orders: 4,
        } as T;
      }
      if (sql.includes("AS packaging_orders") && sql.includes("FROM fulfilments")) {
        return {
          packaging_orders: 8,
          frozen_orders: 6,
        } as T;
      }
      if (sql.includes("FROM business_applications WHERE status = 'PENDING'")) {
        return { cnt: 2 } as T;
      }
      if (sql.includes("FROM products WHERE is_active = 1")) {
        return { cnt: 102 } as T;
      }
      if (sql.includes("SELECT COUNT(*) AS cnt") && sql.includes("LEFT JOIN inventory inv")) {
        return { cnt: 1 } as T;
      }

      // Quick product lookup
      if (sql.includes("FROM products WHERE id = ?")) {
        return {
          id: "prod-qa-pkg-fixture",
          sku: "TEST-PKG-001",
          is_active: 1,
          is_temporarily_unavailable: 0,
        } as T;
      }

      // CSV SKU existence check
      if (sql.includes("SELECT id FROM products WHERE sku = ?")) {
        return args[0] === "TEST-PKG-001"
          ? ({ id: "prod-qa-pkg-fixture" } as T)
          : (null as T);
      }

      // Fulfilment lookups
      if (sql.includes("FROM fulfilments WHERE id = ?")) {
        const fulId = String(args[0] ?? "");
        if (fulId === "ful_pkg_1") {
          return {
            id: "ful_pkg_1",
            order_id: "ord_1",
            fulfilment_type: "NATIONAL_PACKAGING",
          } as T;
        }
        if (fulId === "ful_frz_1") {
          return {
            id: "ful_frz_1",
            order_id: "ord_1",
            fulfilment_type: "LOCAL_FROZEN",
          } as T;
        }
        return null;
      }

      // Order lookup for payment update
      if (sql.includes("SELECT id, payment_status FROM orders WHERE id = ?")) {
        return {
          id: String(args[0]),
          payment_status: "PENDING",
        } as T;
      }

      return null;
    },
    async all<T>() {
      executedSqls.push({ sql, args });
      if (sql.includes("FROM inventory inv") || sql.includes("LEFT JOIN inventory inv")) {
        return {
          results: [
            {
              id: "prod-low-1",
              sku: "TEST-PKG-001",
              name: "Packaging Test Carton",
              stock_qty: 4,
              reserved_qty: 1,
              low_stock_threshold: 10,
            },
          ] as T[],
          success: true,
          meta: {} as D1Meta,
        };
      }
      if (sql.includes("SELECT id, slug FROM categories")) {
        return {
          results: [
            { id: "cat-pizza-boxes", slug: "pizza-boxes" },
            { id: "cat-chicken-nonveg", slug: "chicken-non-veg-snacks" },
          ] as T[],
          success: true,
          meta: {} as D1Meta,
        };
      }
      if (sql.includes("SELECT id, slug FROM brands")) {
        return {
          results: [{ id: "brand-triken", slug: "triken" }] as T[],
          success: true,
          meta: {} as D1Meta,
        };
      }
      return { results: [] as T[], success: true, meta: {} as D1Meta };
    },
    async run() {
      executedSqls.push({ sql, args });
      return { success: true, meta: { changes: 1 } as D1Meta };
    },
  });

  const db = {
    prepare(sql: string) {
      return makeStmt(sql);
    },
    async batch(stmts: Array<{ run?: () => Promise<unknown> }>) {
      const results = [];
      for (const s of stmts) {
        if (s.run) {
          results.push(await s.run());
        } else {
          results.push({ success: true });
        }
      }
      return results;
    },
  } as unknown as D1Database;

  return { db, executedSqls };
}

describe("Stage 5 CSV helpers", () => {
  it("escapes commas, quotes, newlines and neutralizes leading formula characters", () => {
    expect(escapeCsvCell("plain")).toBe("plain");
    expect(escapeCsvCell('Pizza Box 10" Large')).toBe('"Pizza Box 10"" Large"');
    expect(escapeCsvCell("A, B")).toBe('"A, B"');
    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(escapeCsvCell("+123")).toBe("'+123");
    expect(escapeCsvCell("-45")).toBe("'-45");
    expect(escapeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("builds and parses RFC-4180 CSV documents including quoted fields & CRLF", () => {
    const csv = buildCsvDocument(
      ["sku", "name", "retail_price_inr"],
      [
        ["PKG-1", 'Burger Box, "Mini"', "450.00"],
        ["FRZ-1", "Chicken Momos", "250.00"],
      ],
    );
    const parsed = parseCsvRecords(csv);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toEqual({
      sku: "PKG-1",
      name: 'Burger Box, "Mini"',
      retail_price_inr: "450.00",
    });
    expect(parsed[1]?.sku).toBe("FRZ-1");
  });
});

describe("Stage 5 Admin API endpoints & RBAC", () => {
  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: "Bearer a_valid_length_session_token_for_tests_123456",
  };

  it("rejects non-admin CUSTOMER users with 403 and unauthenticated guests with 401", async () => {
    const { db: custDb } = createAdminMockD1({ role: "CUSTOMER" });

    const guestRes = await app.fetch(
      new Request("http://localhost/api/v1/admin/dashboard"),
      { DB: custDb },
    );
    expect(guestRes.status).toBe(401);

    const custRes = await app.fetch(
      new Request("http://localhost/api/v1/admin/dashboard", {
        headers: authHeaders,
      }),
      { DB: custDb },
    );
    expect(custRes.status).toBe(403);
  });

  it("returns dashboard KPI summary and low-stock items for active ADMIN", async () => {
    const { db } = createAdminMockD1({ role: "ADMIN" });
    const res = await app.fetch(
      new Request("http://localhost/api/v1/admin/dashboard", {
        headers: authHeaders,
      }),
      { DB: db },
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as any;
    expect(json.ok).toBe(true);
    expect(json.data).toMatchObject({
      totalOrders: 12,
      totalSalesPaise: 1540000,
      retailOrders: 9,
      wholesaleOrders: 3,
      packagingOrders: 8,
      frozenOrders: 6,
      pendingOrders: 4,
      pendingWholesaleCount: 2,
      activeProductsCount: 102,
      lowStockProductsCount: 1,
    });
    expect(json.data.lowStockItems[0]?.sku).toBe("TEST-PKG-001");
  });

  it("updates retail/wholesale prices, stock and unavailability via PATCH /products/:id/quick and logs audit entry", async () => {
    const { db, executedSqls } = createAdminMockD1({ role: "ADMIN" });
    const res = await app.fetch(
      new Request(
        "http://localhost/api/v1/admin/products/prod-qa-pkg-fixture/quick",
        {
          method: "PATCH",
          headers: authHeaders,
          body: JSON.stringify({
            retailPriceInr: 475,
            wholesalePriceInr: 380,
            stockQty: 65,
            isTemporarilyUnavailable: true,
          }),
        },
      ),
      { DB: db },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as any;
    expect(json.data.updated).toBe(true);

    const invUpdate = executedSqls.find((s) =>
      s.sql.includes("INSERT INTO inventory"),
    );
    expect(invUpdate?.args).toEqual(["prod-qa-pkg-fixture", 65]);

    const auditInsert = executedSqls.find(
      (s) =>
        s.sql.includes("INSERT INTO audit_logs") &&
        s.args.includes("PRODUCT_QUICK_UPDATED"),
    );
    expect(auditInsert).toBeDefined();
  });

  it("imports valid CSV rows and collects row errors without aborting valid rows", async () => {
    const { db, executedSqls } = createAdminMockD1({ role: "ADMIN" });
    const csvText = [
      "sku,name,category_slug,brand_slug,fulfilment_type,pack_size,unit,weight_grams,min_order_qty,retail_price_inr,wholesale_price_inr,stock_qty,is_active,is_temporarily_unavailable",
      "NEW-BOX-10,10 Inch Kraft Pizza Box,pizza-boxes,,NATIONAL_PACKAGING,50 Nos,Bundle,1800,1,390,320,40,1,0",
      "BAD-ROW-1,Invalid Cat Item,missing-cat,,NATIONAL_PACKAGING,1 Pack,Pack,500,1,100,,10,1,0",
    ].join("\n");

    const res = await app.fetch(
      new Request("http://localhost/api/v1/admin/products/import-csv", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ csvText }),
      }),
      { DB: db },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as any;
    expect(json.ok).toBe(true);
    expect(json.data.importedCount).toBe(1);
    expect(json.data.errors).toHaveLength(1);
    expect(json.data.errors[0]).toContain("missing-cat");
    expect(
      executedSqls.some((s) =>
        s.sql.includes("INSERT INTO products"),
      ),
    ).toBe(true);
  });

  it("enforces packaging vs frozen fulfilment type isolation and updates tracking + payment + audit logs", async () => {
    const { db, executedSqls } = createAdminMockD1({ role: "ADMIN" });

    // Cross-type mismatch must 404
    const mismatchRes = await app.fetch(
      new Request("http://localhost/api/v1/admin/fulfilments/ful_frz_1/packaging", {
        method: "PATCH",
        headers: authHeaders,
        body: JSON.stringify({ status: "DISPATCHED", courierName: "DTDC" }),
      }),
      { DB: db },
    );
    expect(mismatchRes.status).toBe(404);

    // Valid packaging dispatch update
    const pkgRes = await app.fetch(
      new Request("http://localhost/api/v1/admin/fulfilments/ful_pkg_1/packaging", {
        method: "PATCH",
        headers: authHeaders,
        body: JSON.stringify({
          status: "DISPATCHED",
          courierName: "DTDC Express",
          awbNumber: "AWB998877",
        }),
      }),
      { DB: db },
    );
    expect(pkgRes.status).toBe(200);
    expect(
      executedSqls.some(
        (s) =>
          s.sql.includes("UPDATE shipments") &&
          s.args.includes("DTDC Express") &&
          s.args.includes("AWB998877"),
      ),
    ).toBe(true);

    // Valid frozen local delivery update
    const frzRes = await app.fetch(
      new Request("http://localhost/api/v1/admin/fulfilments/ful_frz_1/frozen", {
        method: "PATCH",
        headers: authHeaders,
        body: JSON.stringify({
          status: "OUT_FOR_DELIVERY",
          deliverySlot: "Morning 9AM-12PM",
          driverName: "Ramesh",
          driverPhone: "9848011223",
        }),
      }),
      { DB: db },
    );
    expect(frzRes.status).toBe(200);
    expect(
      executedSqls.some(
        (s) =>
          s.sql.includes("UPDATE local_deliveries") &&
          s.args.includes("Ramesh") &&
          s.args.includes("OUT_FOR_DELIVERY"),
      ),
    ).toBe(true);

    // Controlled admin payment capture update
    const payRes = await app.fetch(
      new Request("http://localhost/api/v1/admin/orders/ord_1/payment", {
        method: "PATCH",
        headers: authHeaders,
        body: JSON.stringify({
          paymentStatus: "PAID",
          referenceNote: "Cash collected on local van",
        }),
      }),
      { DB: db },
    );
    expect(payRes.status).toBe(200);
    expect(
      executedSqls.some(
        (s) =>
          s.sql.includes("UPDATE orders SET payment_status = ?") &&
          s.args[0] === "PAID",
      ),
    ).toBe(true);
  });

  it("reads & updates storefront Best Sellers / Deal of the Day settings with RBAC & audit logging", async () => {
    let savedSettings = {
      show_best_sellers: 1,
      best_sellers_title: "Best Sellers",
      show_deal_of_the_day: 1,
      deal_of_day_title: "Deal of the Day",
      deal_of_day_subtitle: "Special trade & kitchen pack offers on fast-moving SKUs",
      deal_of_day_badge: "DEAL OF THE DAY",
      deal_of_day_valid_until: null as string | null,
      updated_at: "2026-12-26T10:00:00Z",
    };
    const loggedActions: string[] = [];

    const db = {
      prepare(sql: string) {
        const stmt = (args: unknown[] = []) => ({
          bind(...bound: unknown[]) {
            return stmt(bound);
          },
          async first<T>() {
            if (sql.includes("FROM sessions s")) {
              return {
                session_id: "ses_admin_1",
                expires_at: "2099-01-01T00:00:00.000Z",
                user_id: "usr_admin_1",
                email: "admin@raisagencies.local",
                phone: "9347453135",
                role: "ADMIN",
                account_type: "RETAIL",
                status: "ACTIVE",
                full_name: "RAIS Admin",
                preferred_language: "en",
                admin_role: "SUPER_ADMIN",
                admin_is_active: 1,
              } as T;
            }
            if (sql.includes("FROM storefront_settings")) {
              return savedSettings as T;
            }
            return null;
          },
          async all<T>() {
            return { results: [] as T[], success: true, meta: {} as D1Meta };
          },
          async run() {
            if (sql.includes("INSERT INTO storefront_settings")) {
              savedSettings = {
                show_best_sellers: Number(args[0]),
                best_sellers_title: String(args[1]),
                show_deal_of_the_day: Number(args[2]),
                deal_of_day_title: String(args[3]),
                deal_of_day_subtitle: String(args[4]),
                deal_of_day_badge: String(args[5]),
                deal_of_day_valid_until: args[6] ? String(args[6]) : null,
                updated_at: "2026-12-26T15:00:00Z",
              };
            }
            if (sql.includes("INSERT INTO audit_logs")) {
              loggedActions.push(String(args[3] ?? ""));
            }
            return { success: true, meta: { changes: 1 } as D1Meta };
          },
        });
        return stmt();
      },
    } as unknown as D1Database;

    const getRes = await app.fetch(
      new Request("http://localhost/api/v1/admin/storefront-settings", {
        headers: authHeaders,
      }),
      { DB: db },
    );
    expect(getRes.status).toBe(200);
    const getJson = (await getRes.json()) as any;
    expect(getJson.data.showBestSellers).toBe(true);
    expect(getJson.data.showDealOfTheDay).toBe(true);

    const putRes = await app.fetch(
      new Request("http://localhost/api/v1/admin/storefront-settings", {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          showBestSellers: false,
          bestSellersTitle: "Top Movers",
          showDealOfTheDay: true,
          dealOfDayTitle: "Saturday Cold-Chain Steal",
          dealOfDaySubtitle: "Valid on stocked 1kg nuggets & boxes",
          dealOfDayBadge: "TODAY DEAL",
          dealOfDayValidUntil: "Until 8 PM",
        }),
      }),
      { DB: db },
    );
    expect(putRes.status).toBe(200);
    const putJson = (await putRes.json()) as any;
    expect(putJson.data).toMatchObject({
      showBestSellers: false,
      bestSellersTitle: "Top Movers",
      showDealOfTheDay: true,
      dealOfDayTitle: "Saturday Cold-Chain Steal",
      dealOfDayBadge: "TODAY DEAL",
      dealOfDayValidUntil: "Until 8 PM",
    });
    expect(loggedActions).toContain("STOREFRONT_SETTINGS_UPDATED");
  });
});
