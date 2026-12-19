import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/index";
import { resetRateLimiterForTests } from "../src/middleware/rateLimit";

function createSecurityMockD1(options?: {
  userRole?: "CUSTOMER" | "ADMIN";
  userId?: string;
  wholesaleStatus?: "PENDING" | "APPROVED" | "REJECTED" | null;
  productTemporarilyUnavailable?: boolean;
}) {
  const executedSqls: Array<{ sql: string; args: unknown[] }> = [];
  const role = options?.userRole ?? "CUSTOMER";
  const userId = options?.userId ?? "usr_cust_a";
  const wholesaleStatus = options?.wholesaleStatus ?? null;

  const makeStmt = (sql: string, args: unknown[] = []) => ({
    bind(...boundArgs: unknown[]) {
      return makeStmt(sql, boundArgs);
    },
    async first<T>() {
      executedSqls.push({ sql, args });

      if (sql.includes("FROM sessions s") && sql.includes("INNER JOIN users u")) {
        return {
          session_id: "ses_1",
          expires_at: "2099-01-01T00:00:00.000Z",
          user_id: userId,
          email: role === "ADMIN" ? "admin@raisagencies.local" : "cust@example.com",
          phone: "9876543210",
          role,
          account_type: wholesaleStatus === "APPROVED" ? "WHOLESALE" : "RETAIL",
          status: "ACTIVE",
          full_name: role === "ADMIN" ? "RAIS Admin" : "Customer User",
          preferred_language: "en",
          admin_role: role === "ADMIN" ? "SUPER_ADMIN" : null,
          admin_is_active: role === "ADMIN" ? 1 : null,
        } as T;
      }

      if (sql.includes("FROM business_applications")) {
        if (!wholesaleStatus) return null;
        return {
          id: "ba_1",
          user_id: userId,
          business_name: "Rayachoty Cafe",
          contact_person: "Buyer",
          mobile: "9876543210",
          email: "cust@example.com",
          business_type: "CAFE",
          business_address: "Main Road",
          pincode: "516269",
          gst_number: null,
          verification_notes: null,
          status: wholesaleStatus,
          rejection_reason: null,
          reviewed_at: null,
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        } as T;
      }

      if (sql.includes("SELECT id, email, phone, password_hash")) {
        return null;
      }

      if (sql.includes("FROM products p") && sql.includes("p.is_temporarily_unavailable")) {
        return {
          id: "prod_frz_1",
          name: "Triken Chicken Momos",
          min_order_qty: 1,
          is_active: 1,
          is_temporarily_unavailable: options?.productTemporarilyUnavailable ? 1 : 0,
          stock_qty: 20,
          reserved_qty: 0,
        } as T;
      }

      // Idempotency duplicate order match
      if (sql.includes("idempotency_key = ?")) {
        return { id: "ord_existing_1" } as T;
      }

      // Full order detail for deduplicated return or order ownership isolation check
      if (sql.includes("FROM orders") && sql.includes("WHERE id = ?")) {
        const requestedOrderId = String(args[0] ?? "");
        const ownerId =
          requestedOrderId === "ord_other_user_99" ? "usr_cust_b" : userId;
        return {
          id: requestedOrderId,
          order_number: "RAIS-DEDUP-001",
          user_id: ownerId,
          customer_tier: "RETAIL",
          status: "PENDING",
          payment_status: "PENDING",
          payment_method: "COD",
          subtotal_paise: 45000,
          discount_paise: 0,
          shipping_paise: 6000,
          tax_paise: 0,
          total_paise: 51000,
          coupon_code: null,
          notes: null,
          created_at: "2026-12-19T00:00:00.000Z",
          shipping_address_snapshot_json: JSON.stringify({
            label: "Home",
            recipientName: "Customer User",
            phone: "9876543210",
            line1: "Sundupalli Road",
            line2: null,
            landmark: null,
            city: "Rayachoty",
            district: "Annamayya",
            state: "Andhra Pradesh",
            pincode: "516269",
          }),
        } as T;
      }

      if (sql.includes("FROM payments WHERE order_id = ?")) {
        return null;
      }

      return null;
    },
    async all<T>() {
      executedSqls.push({ sql, args });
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
      const res = [];
      for (const s of stmts) {
        res.push(s.run ? await s.run() : { success: true });
      }
      return res;
    },
  } as unknown as D1Database;

  return { db, executedSqls };
}

describe("Stage 6 Security Hardening, Rate Limiting & Acceptance Guards", () => {
  beforeEach(() => {
    resetRateLimiterForTests();
  });

  it("sets hardened security headers and private no-store cache headers on sensitive/auth routes", async () => {
    const { db } = createSecurityMockD1({ userRole: "CUSTOMER" });

    const sessionRes = await app.fetch(
      new Request("http://localhost/api/v1/auth/session", {
        headers: {
          Authorization: "Bearer a_valid_session_token_for_header_test_1234",
        },
      }),
      { DB: db },
    );

    expect(sessionRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(sessionRes.headers.get("X-Frame-Options")).toBe("DENY");
    expect(sessionRes.headers.get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(sessionRes.headers.get("Permissions-Policy")).toContain(
      "geolocation=()",
    );
    expect(sessionRes.headers.get("Cache-Control")).toContain("no-store");

    // Public delivery check also carries security headers
    const healthRes = await app.fetch(
      new Request("http://localhost/api/v1/health"),
      { DB: db },
    );
    expect(healthRes.headers.get("X-Frame-Options")).toBe("DENY");
  });

  it("enforces sliding-window 429 rate limiting on POST /auth/login while keeping GET /orders isolated from POST /orders", async () => {
    const { db } = createSecurityMockD1({ userRole: "CUSTOMER" });

    // 15 login requests succeed (or fail auth cleanly with 401), 16th triggers 429
    for (let i = 0; i < 15; i++) {
      const res = await app.fetch(
        new Request("http://localhost/api/v1/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "CF-Connecting-IP": "203.0.113.55",
          },
          body: JSON.stringify({
            identifier: "nobody@example.com",
            password: "WrongPassword#123",
          }),
        }),
        { DB: db },
      );
      expect(res.status).toBe(401);
    }

    const blockedRes = await app.fetch(
      new Request("http://localhost/api/v1/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "CF-Connecting-IP": "203.0.113.55",
        },
        body: JSON.stringify({
          identifier: "nobody@example.com",
          password: "WrongPassword#123",
        }),
      }),
      { DB: db },
    );
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get("Retry-After")).toBeTruthy();

    // 20 GET /orders requests should NOT hit the POST-only /orders bucket
    for (let i = 0; i < 20; i++) {
      const ordersListRes = await app.fetch(
        new Request("http://localhost/api/v1/orders", {
          headers: {
            Authorization: "Bearer a_valid_session_token_for_header_test_1234",
            "CF-Connecting-IP": "203.0.113.55",
          },
        }),
        { DB: db },
      );
      expect(ordersListRes.status).toBe(200);
    }
  });

  it("blocks adding a product marked temporarily unavailable by admin", async () => {
    const { db } = createSecurityMockD1({
      productTemporarilyUnavailable: true,
    });

    const res = await app.fetch(
      new Request("http://localhost/api/v1/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: "prod_frz_1", quantity: 1 }),
      }),
      { DB: db },
    );
    expect(res.status).toBe(400);
    const json = (await res.json()) as any;
    expect(json.error).toMatch(/temporarily unavailable/i);
  });

  it("prevents Customer A from viewing Customer B's order detail (404 IDOR check)", async () => {
    const { db, executedSqls } = createSecurityMockD1({
      userRole: "CUSTOMER",
      userId: "usr_cust_a",
    });

    const res = await app.fetch(
      new Request("http://localhost/api/v1/orders/ord_other_user_99", {
        headers: {
          Authorization: "Bearer a_valid_session_token_for_header_test_1234",
        },
      }),
      { DB: db },
    );

    expect(res.status).toBe(404);
    expect(
      executedSqls.some(
        (s) =>
          s.sql.includes("FROM orders") && s.args.includes("ord_other_user_99"),
      ),
    ).toBe(true);
  });

  it("deduplicates duplicate order submissions via Idempotency-Key and prevents self-suspension of admin", async () => {
    const { db } = createSecurityMockD1({
      userRole: "ADMIN",
      userId: "usr_admin_self",
    });

    // Duplicate Idempotency-Key safely returns existing order without re-creating
    const dedupRes = await app.fetch(
      new Request("http://localhost/api/v1/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer a_valid_session_token_for_header_test_1234",
          "Idempotency-Key": "idem-duplicate-check-001",
        },
        body: JSON.stringify({
          addressId: "adr_1",
          paymentMethod: "COD",
          totalPaise: 1, // ignored server-side
          paymentStatus: "PAID", // ignored server-side
        }),
      }),
      { DB: db },
    );
    expect(dedupRes.status).toBe(200);
    const dedupJson = (await dedupRes.json()) as any;
    expect(dedupJson.data.deduplicated).toBe(true);
    expect(dedupJson.data.order.orderNumber).toBe("RAIS-DEDUP-001");
    expect(dedupJson.data.order.totalPaise).toBe(51000);
    expect(dedupJson.data.order.paymentStatus).toBe("PENDING");

    // Admin cannot suspend own active admin account
    const selfSuspendRes = await app.fetch(
      new Request("http://localhost/api/v1/admin/customers/usr_admin_self/status", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer a_valid_session_token_for_header_test_1234",
        },
        body: JSON.stringify({ status: "SUSPENDED" }),
      }),
      { DB: db },
    );
    expect(selfSuspendRes.status).toBe(400);
  });

  it("revokes active sessions atomically when admin suspends another customer account", async () => {
    const { db, executedSqls } = createSecurityMockD1({
      userRole: "ADMIN",
      userId: "usr_admin_self",
    });

    const suspendRes = await app.fetch(
      new Request("http://localhost/api/v1/admin/customers/usr_bad_actor/status", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer a_valid_session_token_for_header_test_1234",
        },
        body: JSON.stringify({ status: "SUSPENDED" }),
      }),
      { DB: db },
    );

    expect(suspendRes.status).toBe(200);
    expect(
      executedSqls.some(
        (s) =>
          s.sql.includes("UPDATE sessions SET revoked_at") &&
          s.args.includes("usr_bad_actor"),
      ),
    ).toBe(true);
  });
});
