import { Hono } from "hono";
import { z } from "zod";
import { getClientIpHash, recordAuditLog } from "../lib/audit";
import { mapWholesaleRow, requireAdmin } from "../middleware/auth";
import type { AppEnv } from "../types";

export const adminRoutes = new Hono<AppEnv>();

adminRoutes.use("*", requireAdmin);

adminRoutes.get("/wholesale/applications", async (c) => {
  const statusFilter = c.req.query("status");
  const validStatuses = new Set([
    "PENDING",
    "APPROVED",
    "REJECTED",
    "SUSPENDED",
  ]);

  const where =
    statusFilter && validStatuses.has(statusFilter)
      ? "WHERE ba.status = ?"
      : "";
  const bindings =
    statusFilter && validStatuses.has(statusFilter) ? [statusFilter] : [];

  const { results } = await c.env.DB.prepare(
    `SELECT ba.id, ba.user_id, ba.business_name, ba.contact_person, ba.mobile,
            ba.email, ba.business_type, ba.business_address, ba.pincode,
            ba.gst_number, ba.verification_notes, ba.status,
            ba.rejection_reason, ba.reviewed_at, ba.created_at, ba.updated_at,
            u.email AS applicant_email, u.phone AS applicant_phone,
            cp.full_name AS applicant_name
     FROM business_applications ba
     INNER JOIN users u ON u.id = ba.user_id
     LEFT JOIN customer_profiles cp ON cp.user_id = u.id
     ${where}
     ORDER BY CASE ba.status WHEN 'PENDING' THEN 0 ELSE 1 END ASC, ba.created_at DESC`,
  )
    .bind(...bindings)
    .all<any>();

  const applications = results.map((row) => ({
    ...mapWholesaleRow(row),
    applicantEmail: row.applicant_email,
    applicantPhone: row.applicant_phone,
    applicantName: row.applicant_name,
  }));

  return c.json({ ok: true, data: { applications } });
});

const decisionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "SUSPEND"]),
  reason: z.string().trim().max(300).optional(),
});

adminRoutes.post("/wholesale/applications/:id/decision", async (c) => {
  const auth = c.get("auth")!;
  const appId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = decisionSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      { ok: false, error: "Invalid decision action (APPROVE, REJECT, or SUSPEND)" },
      400,
    );
  }

  const existing = await c.env.DB.prepare(
    `SELECT id, user_id, business_name, status FROM business_applications WHERE id = ? LIMIT 1`,
  )
    .bind(appId)
    .first<{
      id: string;
      user_id: string;
      business_name: string;
      status: string;
    }>();

  if (!existing) {
    return c.json({ ok: false, error: "Wholesale application not found" }, 404);
  }

  const nextStatus =
    parsed.data.action === "APPROVE"
      ? "APPROVED"
      : parsed.data.action === "REJECT"
        ? "REJECTED"
        : "SUSPENDED";
  const nextAccountType =
    parsed.data.action === "APPROVE" ? "WHOLESALE" : "RETAIL";
  const reason = parsed.data.reason?.trim() || null;
  const nowIso = new Date().toISOString();
  const ipHash = await getClientIpHash(c.req.raw);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE business_applications
       SET status = ?,
           reviewed_by = ?,
           reviewed_at = ?,
           rejection_reason = ?,
           updated_at = ?
       WHERE id = ?`,
    ).bind(nextStatus, auth.user.id, nowIso, reason, nowIso, appId),
    c.env.DB.prepare(
      `UPDATE users
       SET account_type = ?,
           updated_at = ?
       WHERE id = ?`,
    ).bind(nextAccountType, nowIso, existing.user_id),
  ]);

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: `WHOLESALE_${nextStatus}`,
    entityType: "business_application",
    entityId: appId,
    before: { status: existing.status },
    after: {
      status: nextStatus,
      accountType: nextAccountType,
      userId: existing.user_id,
      reason,
    },
    ipHash,
  });

  return c.json({
    ok: true,
    data: {
      applicationId: appId,
      userId: existing.user_id,
      status: nextStatus,
      accountType: nextAccountType,
    },
  });
});

adminRoutes.get("/audit-logs", async (c) => {
  const limit = Math.min(Math.max(Number(c.req.query("limit") ?? "30"), 1), 100);
  const { results } = await c.env.DB.prepare(
    `SELECT id, actor_user_id, actor_role, action, entity_type, entity_id,
            before_json, after_json, created_at
     FROM audit_logs
     ORDER BY created_at DESC
     LIMIT ?`,
  )
    .bind(limit)
    .all();

  return c.json({ ok: true, data: { logs: results } });
});
