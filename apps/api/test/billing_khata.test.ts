import { describe, expect, it } from "vitest";
import { DEFAULT_BILL_SETTINGS, formatInrPaiseInWords } from "@rais/shared";
import app from "../src/index";
import { computeOrderBillLedger } from "../src/services/billing";

describe("Branded Wholesale Bill & Khata Ledger Engine", () => {
  it("converts Indian Rupee amounts in paise to authentic Indian English words", () => {
    // User's uploaded bill exact total: ₹11,071.00
    expect(formatInrPaiseInWords(1107100)).toBe(
      "Rupees Eleven Thousand Seventy One Only",
    );
    expect(formatInrPaiseInWords(0)).toBe("Rupees Zero Only");
    expect(formatInrPaiseInWords(1250050)).toBe(
      "Rupees Twelve Thousand Five Hundred and Fifty Paise Only",
    );
    expect(formatInrPaiseInWords(25000000)).toBe("Rupees Two Lakh Fifty Thousand Only");
  });

  it("computes Previous Due + Bill Total = Current Balance Due accurately and clears on PAID", async () => {
    const db = {
      prepare(sql: string) {
        const stmt = {
          bind() {
            return stmt;
          },
          async first<T>() {
            if (sql.includes("FROM orders")) {
              // Prior unpaid orders sum: ₹5,726.00
              return { prior_paise: 572600 } as T;
            }
            if (sql.includes("FROM customer_ledger_entries")) {
              // Opening Khata balance adjustment: +₹5,000.00 -> Total prior due = ₹10,726.00
              return { net_paise: 500000 } as T;
            }
            return null;
          },
        };
        return stmt as unknown as D1PreparedStatement;
      },
    } as unknown as D1Database;

    const pendingBill = await computeOrderBillLedger(db, {
      userId: "user-quba",
      orderId: "ord-263",
      orderCreatedAt: "2026-12-23T14:31:00Z",
      orderTotalPaise: 34500, // ₹345.00
      orderStatus: "CONFIRMED",
      paymentStatus: "PENDING",
      enableKhata: true,
    });

    expect(pendingBill.billTotalPaise).toBe(34500);
    expect(pendingBill.previousDuePaise).toBe(1072600);
    expect(pendingBill.currentBalanceDuePaise).toBe(1107100);
    expect(pendingBill.totalDueInWords).toBe(
      "Rupees Eleven Thousand Seventy One Only",
    );

    const paidBill = await computeOrderBillLedger(db, {
      userId: "user-quba",
      orderId: "ord-263",
      orderCreatedAt: "2026-12-23T14:31:00Z",
      orderTotalPaise: 34500,
      orderStatus: "CONFIRMED",
      paymentStatus: "PAID",
      enableKhata: true,
    });
    expect(paidBill.currentBalanceDuePaise).toBe(1072600);

    const singleBillOnly = await computeOrderBillLedger(db, {
      userId: "user-quba",
      orderId: "ord-263",
      orderCreatedAt: "2026-12-23T14:31:00Z",
      orderTotalPaise: 34500,
      orderStatus: "CONFIRMED",
      paymentStatus: "PENDING",
      enableKhata: false,
    });
    expect(singleBillOnly.previousDuePaise).toBe(0);
    expect(singleBillOnly.currentBalanceDuePaise).toBe(34500);
  });

  it("blocks unauthenticated access to Admin Bill Studio and Khata Ledger routes", async () => {
    const emptyDb = {
      prepare() {
        const s = {
          bind() {
            return s;
          },
          async first() {
            return null;
          },
          async all() {
            return { results: [], success: true, meta: {} };
          },
          async run() {
            return { success: true, meta: {} };
          },
        };
        return s as unknown as D1PreparedStatement;
      },
    } as unknown as D1Database;

    const env = {
      DB: emptyDb,
      JWT_SECRET: "test-secret",
      APP_ENV: "test",
    } as any;

    const resGet = await app.request("/api/v1/admin/bill-settings", undefined, env);
    expect(resGet.status).toBe(401);

    const resPut = await app.request(
      "/api/v1/admin/bill-settings",
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(DEFAULT_BILL_SETTINGS),
      },
      env,
    );
    expect(resPut.status).toBe(401);

    const resLedger = await app.request(
      "/api/v1/admin/customers/user-1/ledger",
      undefined,
      env,
    );
    expect(resLedger.status).toBe(401);
  });
});
