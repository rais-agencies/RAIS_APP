import { Hono } from "hono";
import { z } from "zod";
import { BUSINESS_TYPES, INDIAN_PINCODE_REGEX } from "@rais/shared";
import { getClientIpHash, recordAuditLog } from "../lib/audit";
import { generateId } from "../lib/crypto";
import { mapWholesaleRow, requireAuth } from "../middleware/auth";
import type { AppEnv } from "../types";

export const wholesaleRoutes = new Hono<AppEnv>();

wholesaleRoutes.use("*", requireAuth);

const applySchema = z.object({
  businessName: z.string().trim().min(2, "Business name is required").max(120),
  contactPerson: z.string().trim().min(2, "Contact person is required").max(80),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9][0-9]{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .optional()
    .or(z.literal("")),
  businessType: z.enum(BUSINESS_TYPES),
  businessAddress: z
    .string()
    .trim()
    .min(8, "Complete business address is required")
    .max(300),
  pincode: z
    .string()
    .trim()
    .regex(INDIAN_PINCODE_REGEX, "Enter a valid 6-digit Indian PIN code"),
  gstNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
      "Enter a valid 15-character GSTIN or leave blank",
    )
    .optional()
    .or(z.literal("")),
  verificationNotes: z.string().trim().max(500).optional().or(z.literal("")),
});

wholesaleRoutes.get("/status", async (c) => {
  const auth = c.get("auth")!;
  return c.json({
    ok: true,
    data: {
      wholesaleApproved: auth.user.wholesaleApproved,
      accountType: auth.user.accountType,
      application: auth.wholesaleApplication,
    },
  });
});

wholesaleRoutes.post("/apply", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = applySchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid wholesale application",
        details: parsed.error.flatten(),
      },
      400,
    );
  }

  if (auth.wholesaleApplication?.status === "PENDING") {
    return c.json(
      {
        ok: false,
        error: "You already have a wholesale application awaiting admin review.",
      },
      409,
    );
  }

  if (auth.user.wholesaleApproved) {
    return c.json(
      {
        ok: false,
        error: "Your business account is already approved for wholesale pricing.",
      },
      409,
    );
  }

  const appId = generateId("biz");
  const ipHash = await getClientIpHash(c.req.raw);

  await c.env.DB.prepare(
    `INSERT INTO business_applications (
      id, user_id, business_name, contact_person, mobile, email,
      business_type, business_address, pincode, gst_number,
      verification_notes, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
  )
    .bind(
      appId,
      auth.user.id,
      parsed.data.businessName,
      parsed.data.contactPerson,
      parsed.data.mobile,
      parsed.data.email?.trim() || null,
      parsed.data.businessType,
      parsed.data.businessAddress,
      parsed.data.pincode,
      parsed.data.gstNumber?.trim() || null,
      parsed.data.verificationNotes?.trim() || null,
    )
    .run();

  await recordAuditLog(c.env.DB, {
    actorUserId: auth.user.id,
    actorRole: auth.user.role,
    action: "WHOLESALE_APPLICATION_SUBMITTED",
    entityType: "business_application",
    entityId: appId,
    after: {
      businessName: parsed.data.businessName,
      businessType: parsed.data.businessType,
      pincode: parsed.data.pincode,
    },
    ipHash,
  });

  const inserted = await c.env.DB.prepare(
    `SELECT id, user_id, business_name, contact_person, mobile, email,
            business_type, business_address, pincode, gst_number,
            verification_notes, status, rejection_reason, reviewed_at,
            created_at, updated_at
     FROM business_applications WHERE id = ?`,
  )
    .bind(appId)
    .first<any>();

  return c.json(
    {
      ok: true,
      data: {
        application: inserted ? mapWholesaleRow(inserted) : null,
      },
    },
    201,
  );
});
