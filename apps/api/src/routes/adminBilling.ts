import { Hono } from "hono";
import { z } from "zod";
import { getClientIpHash, recordAuditLog } from "../lib/audit";
import { requireAdminScope } from "../middleware/auth";
import {
  getBillSettings,
  getCustomerLedgerSummary,
  recordCustomerLedgerEntry,
  updateBillSettings,
} from "../services/billing";
import type { AppEnv } from "../types";

export const adminBillingRoutes = new Hono<AppEnv>();

adminBillingRoutes.get(
  "/bill-settings",
  requireAdminScope(["SUPER_ADMIN", "MANAGER", "ORDER_STAFF"]),
  async (c) => {
    const config = await getBillSettings(c.env.DB);
    return c.json({ ok: true, data: config });
  },
);

const billSettingsSchema = z.object({
  headerSubtitle: z.string().trim().min(2).max(160),
  secondaryPhone: z.string().trim().max(30),
  contactEmail: z.string().trim().max(120),
  websiteUrl: z.string().trim().max(200),
  gstNumber: z.string().trim().max(30),
  upiId: z.string().trim().min(3).max(80),
  upiPayeeName: z.string().trim().min(2).max(120),
  defaultTermsText: z.string().trim().min(2).max(160),
  dispatchScheduleText: z.string().trim().min(2).max(240),
  damagePolicyText: z.string().trim().min(2).max(240),
  signatoryLabel: z.string().trim().min(2).max(120),
  thankYouTemplate: z.string().trim().min(2).max(160),
  crossSellTitle: z.string().trim().min(2).max(140),
  scanBannerTitle: z.string().trim().min(2).max(120),
  scanBannerTelugu: z.string().trim().max(140),
  scanTargetUrl: z.string().trim().min(4).max(240),
  whatsappNumber: z.string().trim().min(8).max(20),
  googleReviewUrl: z.string().trim().max(300),
  instagramUrl: z.string().trim().max(300),
  youtubeUrl: z.string().trim().max(300),
  facebookUrl: z.string().trim().max(300),
  showGstColumns: z.boolean(),
  showCrossSell: z.boolean(),
  showKhataPreviousDue: z.boolean(),
  showUpiBox: z.boolean(),
  showQrSocialBanner: z.boolean(),
  showReceiverSignoff: z.boolean(),
});

adminBillingRoutes.put(
  "/bill-settings",
  requireAdminScope(["SUPER_ADMIN", "MANAGER"]),
  async (c) => {
    const auth = c.get("auth")!;
    const body = await c.req.json().catch(() => null);
    const parsed = billSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? "Invalid bill settings",
        },
        400,
      );
    }

    const updated = await updateBillSettings(c.env.DB, parsed.data);
    await recordAuditLog(c.env.DB, {
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: "BILL_SETTINGS_UPDATED",
      entityType: "bill_settings",
      entityId: "1",
      after: parsed.data,
      ipHash: await getClientIpHash(c.req.raw),
    });

    return c.json({ ok: true, data: updated });
  },
);

adminBillingRoutes.get(
  "/customers/:id/ledger",
  requireAdminScope(["SUPER_ADMIN", "MANAGER", "ORDER_STAFF"]),
  async (c) => {
    const userId = c.req.param("id");
    const summary = await getCustomerLedgerSummary(c.env.DB, userId);
    if (!summary) {
      return c.json({ ok: false, error: "Customer not found" }, 404);
    }
    return c.json({ ok: true, data: summary });
  },
);

const ledgerEntrySchema = z.object({
  entryType: z.enum(["OPENING_BALANCE", "CREDIT_ADJUSTMENT", "PAYMENT_RECEIVED"]),
  amountInr: z.coerce.number().positive().max(10_000_000),
  note: z.string().trim().min(2).max(240),
  orderId: z.string().trim().max(80).optional().nullable(),
});

adminBillingRoutes.post(
  "/customers/:id/ledger",
  requireAdminScope(["SUPER_ADMIN", "MANAGER"]),
  async (c) => {
    const auth = c.get("auth")!;
    const userId = c.req.param("id");
    const body = await c.req.json().catch(() => null);
    const parsed = ledgerEntrySchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? "Invalid Khata entry",
        },
        400,
      );
    }

    const exists = await c.env.DB.prepare(`SELECT id FROM users WHERE id = ? LIMIT 1`)
      .bind(userId)
      .first<{ id: string }>();
    if (!exists) {
      return c.json({ ok: false, error: "Customer not found" }, 404);
    }

    const created = await recordCustomerLedgerEntry(c.env.DB, {
      userId,
      entryType: parsed.data.entryType,
      amountInr: parsed.data.amountInr,
      note: parsed.data.note,
      orderId: parsed.data.orderId,
      recordedBy: auth.user.id,
    });

    await recordAuditLog(c.env.DB, {
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: "CUSTOMER_LEDGER_ENTRY_RECORDED",
      entityType: "user",
      entityId: userId,
      after: { ...parsed.data, ...created },
      ipHash: await getClientIpHash(c.req.raw),
    });

    const summary = await getCustomerLedgerSummary(c.env.DB, userId);
    return c.json({ ok: true, data: summary }, 201);
  },
);

const customerCodeSchema = z.object({
  customerCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,24}$/, "Code must be 3-24 uppercase letters, numbers, or dashes"),
});

adminBillingRoutes.patch(
  "/customers/:id/code",
  requireAdminScope(["SUPER_ADMIN", "MANAGER"]),
  async (c) => {
    const auth = c.get("auth")!;
    const userId = c.req.param("id");
    const body = await c.req.json().catch(() => null);
    const parsed = customerCodeSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? "Invalid customer code",
        },
        400,
      );
    }

    try {
      await c.env.DB.prepare(
        `UPDATE users SET customer_code = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
      )
        .bind(parsed.data.customerCode, userId)
        .run();
    } catch {
      return c.json(
        { ok: false, error: "Customer code is already assigned to another account" },
        409,
      );
    }

    await recordAuditLog(c.env.DB, {
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: "CUSTOMER_CODE_UPDATED",
      entityType: "user",
      entityId: userId,
      after: parsed.data,
      ipHash: await getClientIpHash(c.req.raw),
    });

    return c.json({ ok: true, data: { userId, customerCode: parsed.data.customerCode } });
  },
);
