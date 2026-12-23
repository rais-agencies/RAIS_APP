import { Hono } from "hono";
import { z } from "zod";
import { getClientIpHash, recordAuditLog } from "../lib/audit";
import {
  generateId,
  generateSessionToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "../lib/crypto";
import {
  buildSessionCookie,
  extractRawSessionToken,
  mapWholesaleRow,
} from "../middleware/auth";
import {
  extractGuestCartToken,
  mergeGuestCartIntoUserCart,
} from "../services/cart";
import type { AppEnv } from "../types";

export const authRoutes = new Hono<AppEnv>();

const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;

function normalizePhone(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^(\+91|91|0)/, "").replace(/[\s-]+/g, "");
  return cleaned.length > 0 ? cleaned : null;
}

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required").max(80),
    email: z
      .string()
      .trim()
      .email("Enter a valid email address")
      .optional()
      .or(z.literal("")),
    phone: z.string().trim().optional().or(z.literal("")),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128),
    preferredLanguage: z.enum(["en", "te", "hi"]).optional(),
  })
  .superRefine((data, ctx) => {
    const email = data.email?.trim() || "";
    const phone = normalizePhone(data.phone) || "";
    if (!email && !phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide an email address or 10-digit Indian mobile number",
        path: ["email"],
      });
    }
    if (phone && !INDIAN_MOBILE_REGEX.test(phone)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid 10-digit Indian mobile number",
        path: ["phone"],
      });
    }
  });

const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Enter email or mobile number").max(120),
  password: z.string().min(1, "Password is required").max(128),
});

async function createSessionForUser(
  db: D1Database,
  userId: string,
  request: Request,
  ipHash: string | null,
): Promise<{ sessionId: string; rawToken: string }> {
  const sessionId = generateId("ses");
  const rawToken = generateSessionToken();
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
  const userAgent = request.headers.get("User-Agent")?.slice(0, 240) ?? null;

  await db
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, user_agent, ip_hash, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(sessionId, userId, tokenHash, userAgent, ipHash, expiresAt)
    .run();

  return { sessionId, rawToken };
}

authRoutes.post("/register", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid registration details",
        details: parsed.error.flatten(),
      },
      400,
    );
  }

  const email = parsed.data.email?.trim().toLowerCase() || null;
  const phone = normalizePhone(parsed.data.phone);
  const fullName = parsed.data.fullName;
  const preferredLanguage = parsed.data.preferredLanguage ?? "en";

  const existing = await c.env.DB.prepare(
    `SELECT id FROM users
     WHERE (? IS NOT NULL AND LOWER(email) = ?)
        OR (? IS NOT NULL AND phone = ?)
     LIMIT 1`,
  )
    .bind(email, email, phone, phone)
    .first<{ id: string }>();

  if (existing) {
    return c.json(
      {
        ok: false,
        error: "An account with this email or mobile number already exists",
      },
      409,
    );
  }

  const userId = generateId("usr");
  const passwordHash = await hashPassword(parsed.data.password);
  const ipHash = await getClientIpHash(c.req.raw);

  const profileLang = preferredLanguage === "hi" ? "en" : preferredLanguage;
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO users (id, email, phone, password_hash, role, account_type, status)
       VALUES (?, ?, ?, ?, 'CUSTOMER', 'RETAIL', 'ACTIVE')`,
    ).bind(userId, email, phone, passwordHash),
    c.env.DB.prepare(
      `INSERT INTO customer_profiles (user_id, full_name, preferred_language)
       VALUES (?, ?, ?)`,
    ).bind(userId, fullName, profileLang),
  ]);
  try {
    await c.env.DB.prepare(
      `INSERT INTO customer_preferences (user_id, ui_language, theme_mode)
       VALUES (?, ?, 'light')
       ON CONFLICT(user_id) DO UPDATE SET ui_language = excluded.ui_language`,
    )
      .bind(userId, preferredLanguage)
      .run();
  } catch {
    // Best-effort preferences
  }

  const { rawToken } = await createSessionForUser(
    c.env.DB,
    userId,
    c.req.raw,
    ipHash,
  );

  await mergeGuestCartIntoUserCart(
    c.env.DB,
    userId,
    extractGuestCartToken(c.req.raw),
  );

  await recordAuditLog(c.env.DB, {
    actorUserId: userId,
    actorRole: "CUSTOMER",
    action: "USER_REGISTERED",
    entityType: "user",
    entityId: userId,
    after: { email, phone, accountType: "RETAIL" },
    ipHash,
  });

  c.header("Set-Cookie", buildSessionCookie(rawToken, c.req.url));

  return c.json(
    {
      ok: true,
      data: {
        user: {
          id: userId,
          email,
          phone,
          fullName,
          preferredLanguage,
          role: "CUSTOMER",
          accountType: "RETAIL",
          status: "ACTIVE",
          wholesaleApproved: false,
        },
        wholesaleApplication: null,
        sessionToken: rawToken,
      },
    },
    201,
  );
});

authRoutes.post("/login", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid login credentials",
      },
      400,
    );
  }

  const rawId = parsed.data.identifier.trim();
  const normalizedEmail = rawId.toLowerCase();
  const normalizedPhone = normalizePhone(rawId) ?? rawId;
  const ipHash = await getClientIpHash(c.req.raw);

  // Basic brute-force protection: check recent failed logins from this IP
  if (ipHash) {
    const windowStart = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const failCount = await c.env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM audit_logs
       WHERE action = 'LOGIN_FAILED' AND ip_hash = ? AND created_at > ?`,
    )
      .bind(ipHash, windowStart)
      .first<{ cnt: number }>();
    if (Number(failCount?.cnt ?? 0) >= 12) {
      return c.json(
        {
          ok: false,
          error: "Too many failed login attempts. Please wait 15 minutes and try again.",
        },
        429,
      );
    }
  }

  const userRow = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.phone, u.password_hash, u.role, u.account_type, u.status,
            cp.full_name, cp.preferred_language
     FROM users u
     LEFT JOIN customer_profiles cp ON cp.user_id = u.id
     WHERE LOWER(u.email) = ? OR u.phone = ?
     LIMIT 1`,
  )
    .bind(normalizedEmail, normalizedPhone)
    .first<{
      id: string;
      email: string | null;
      phone: string | null;
      password_hash: string;
      role: "CUSTOMER" | "ADMIN" | "STAFF";
      account_type: "RETAIL" | "WHOLESALE";
      status: "ACTIVE" | "SUSPENDED" | "PENDING_DELETION" | "DELETED";
      full_name: string | null;
      preferred_language: "en" | "te" | "hi" | null;
    }>();

  if (!userRow) {
    await recordAuditLog(c.env.DB, {
      actorUserId: null,
      actorRole: "GUEST",
      action: "LOGIN_FAILED",
      entityType: "auth",
      entityId: normalizedEmail,
      ipHash,
    });
    return c.json({ ok: false, error: "Invalid email/phone or password" }, 401);
  }

  const valid = await verifyPassword(parsed.data.password, userRow.password_hash);
  if (!valid) {
    await recordAuditLog(c.env.DB, {
      actorUserId: userRow.id,
      actorRole: userRow.role,
      action: "LOGIN_FAILED",
      entityType: "user",
      entityId: userRow.id,
      ipHash,
    });
    return c.json({ ok: false, error: "Invalid email/phone or password" }, 401);
  }

  if (userRow.status !== "ACTIVE") {
    return c.json(
      {
        ok: false,
        error: `Account is currently ${userRow.status.toLowerCase().replaceAll("_", " ")}. Contact RAIS support on 9347453135.`,
      },
      403,
    );
  }

  if (userRow.role === "ADMIN") {
    await c.env.DB.prepare(
      `UPDATE admin_users SET last_login_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE user_id = ?`,
    )
      .bind(userRow.id)
      .run();
  }

  const { rawToken } = await createSessionForUser(
    c.env.DB,
    userRow.id,
    c.req.raw,
    ipHash,
  );

  await mergeGuestCartIntoUserCart(
    c.env.DB,
    userRow.id,
    extractGuestCartToken(c.req.raw),
  );

  const appRow = await c.env.DB.prepare(
    `SELECT id, user_id, business_name, contact_person, mobile, email,
            business_type, business_address, pincode, gst_number,
            verification_notes, status, rejection_reason, reviewed_at,
            created_at, updated_at
     FROM business_applications
     WHERE user_id = ?
     ORDER BY created_at DESC
     LIMIT 1`,
  )
    .bind(userRow.id)
    .first<{
      id: string;
      user_id: string;
      business_name: string;
      contact_person: string;
      mobile: string;
      email: string | null;
      business_type: string;
      business_address: string;
      pincode: string;
      gst_number: string | null;
      verification_notes: string | null;
      status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
      rejection_reason: string | null;
      reviewed_at: string | null;
      created_at: string;
      updated_at: string;
    }>();

  const wholesaleApplication = appRow ? mapWholesaleRow(appRow) : null;
  const wholesaleApproved =
    userRow.account_type === "WHOLESALE" &&
    wholesaleApplication?.status === "APPROVED";

  let resolvedLang: "en" | "te" | "hi" = userRow.preferred_language ?? "en";
  try {
    const prefRow = await c.env.DB.prepare(
      `SELECT ui_language FROM customer_preferences WHERE user_id = ? LIMIT 1`,
    )
      .bind(userRow.id)
      .first<{ ui_language: "en" | "te" | "hi" }>();
    if (prefRow?.ui_language) resolvedLang = prefRow.ui_language;
  } catch {
    // Safe fallback
  }

  c.header("Set-Cookie", buildSessionCookie(rawToken, c.req.url));

  return c.json({
    ok: true,
    data: {
      user: {
        id: userRow.id,
        email: userRow.email,
        phone: userRow.phone,
        fullName: userRow.full_name ?? userRow.email ?? userRow.phone ?? "Customer",
        preferredLanguage: resolvedLang,
        role: userRow.role,
        accountType: userRow.account_type,
        status: userRow.status,
        wholesaleApproved,
      },
      wholesaleApplication,
      sessionToken: rawToken,
    },
  });
});

authRoutes.post("/logout", async (c) => {
  const rawToken = extractRawSessionToken(c.req.raw);
  if (rawToken) {
    const tokenHash = await sha256Hex(rawToken);
    await c.env.DB.prepare(
      `UPDATE sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE token_hash = ? AND revoked_at IS NULL`,
    )
      .bind(tokenHash)
      .run();
  }

  c.header("Set-Cookie", buildSessionCookie("", c.req.url, 0));
  return c.json({ ok: true, data: { loggedOut: true } });
});

authRoutes.get("/session", (c) => {
  const auth = c.get("auth");
  return c.json({
    ok: true,
    data: {
      authenticated: Boolean(auth),
      user: auth?.user ?? null,
    },
  });
});
