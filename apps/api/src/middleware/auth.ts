import type { MiddlewareHandler } from "hono";
import type { WholesaleApplicationSummary } from "@rais/shared";
import { parseCookies, sha256Hex } from "../lib/crypto";
import type { AppEnv, AuthContext } from "../types";

export const SESSION_COOKIE_NAME = "rais_session";

interface SessionUserRow {
  session_id: string;
  expires_at: string;
  user_id: string;
  email: string | null;
  phone: string | null;
  role: "CUSTOMER" | "ADMIN" | "STAFF";
  account_type: "RETAIL" | "WHOLESALE";
  status: "ACTIVE" | "SUSPENDED" | "PENDING_DELETION" | "DELETED";
  full_name: string | null;
  preferred_language: "en" | "te" | "hi" | null;
  admin_role:
    | "SUPER_ADMIN"
    | "OPERATIONS"
    | "CATALOG_MANAGER"
    | "MANAGER"
    | "INVENTORY_STAFF"
    | "ORDER_STAFF"
    | null;
  admin_is_active: number | null;
  admin_permissions_json?: string | null;
}

interface WholesaleRow {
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
}

export function mapWholesaleRow(
  row: WholesaleRow,
): WholesaleApplicationSummary {
  return {
    id: row.id,
    userId: row.user_id,
    businessName: row.business_name,
    contactPerson: row.contact_person,
    mobile: row.mobile,
    email: row.email,
    businessType: row.business_type,
    businessAddress: row.business_address,
    pincode: row.pincode,
    gstNumber: row.gst_number,
    verificationNotes: row.verification_notes,
    status: row.status,
    rejectionReason: row.rejection_reason,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function buildSessionCookie(
  token: string,
  requestUrl: string,
  maxAgeSeconds = 60 * 60 * 24 * 30,
): string {
  const isHttps = requestUrl.startsWith("https://");
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function extractRawSessionToken(request: Request): string | null {
  const authHeader = request.headers.get("Authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer.length >= 20) return bearer;
  }

  const cookies = parseCookies(request.headers.get("Cookie") ?? undefined);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken && cookieToken.length >= 20) return cookieToken;

  return null;
}

export const resolveAuthMiddleware: MiddlewareHandler<AppEnv> = async (
  c,
  next,
) => {
  const rawToken = extractRawSessionToken(c.req.raw);
  if (!rawToken) {
    c.set("auth", null);
    return next();
  }

  try {
    const tokenHash = await sha256Hex(rawToken);
    const nowIso = new Date().toISOString();

    const row = await c.env.DB.prepare(
      `SELECT
        s.id AS session_id,
        s.expires_at,
        u.id AS user_id,
        u.email,
        u.phone,
        u.role,
        u.account_type,
        u.status,
        cp.full_name,
        cp.preferred_language,
        au.admin_role,
        au.is_active AS admin_is_active,
        au.permissions_json AS admin_permissions_json
      FROM sessions s
      INNER JOIN users u ON u.id = s.user_id
      LEFT JOIN customer_profiles cp ON cp.user_id = u.id
      LEFT JOIN admin_users au ON au.user_id = u.id
      WHERE s.token_hash = ?
        AND s.revoked_at IS NULL
        AND s.expires_at > ?
        AND u.status = 'ACTIVE'
      LIMIT 1`,
    )
      .bind(tokenHash, nowIso)
      .first<SessionUserRow>();

    if (!row) {
      c.set("auth", null);
      return next();
    }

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
      .bind(row.user_id)
      .first<WholesaleRow>();

    const wholesaleApplication = appRow ? mapWholesaleRow(appRow) : null;
    const wholesaleApproved =
      row.account_type === "WHOLESALE" &&
      wholesaleApplication?.status === "APPROVED";

    let preferredLanguage: "en" | "te" | "hi" = row.preferred_language ?? "en";
    try {
      const prefRow = await c.env.DB.prepare(
        `SELECT ui_language FROM customer_preferences WHERE user_id = ? LIMIT 1`,
      )
        .bind(row.user_id)
        .first<{ ui_language: "en" | "te" | "hi" }>();
      if (prefRow?.ui_language) {
        preferredLanguage = prefRow.ui_language;
      }
    } catch {
      // Optional customer_preferences table on mock DBs
    }

    let staffScope: AuthContext["staffScope"] = undefined;
    if (row.role === "ADMIN" && row.admin_is_active === 1) {
      if (row.admin_role === "SUPER_ADMIN") staffScope = "SUPER_ADMIN";
      else if (row.admin_role === "CATALOG_MANAGER") staffScope = "INVENTORY_STAFF";
      else if (row.admin_role === "OPERATIONS") staffScope = "ORDER_STAFF";
      try {
        const parsedPerms = JSON.parse(row.admin_permissions_json || "{}") as {
          staffScope?: AuthContext["staffScope"];
        };
        if (parsedPerms?.staffScope) staffScope = parsedPerms.staffScope;
      } catch {
        // Default mapping stands
      }
    }

    const auth: AuthContext = {
      sessionId: row.session_id,
      user: {
        id: row.user_id,
        email: row.email,
        phone: row.phone,
        fullName: row.full_name ?? row.email ?? row.phone ?? "Customer",
        preferredLanguage,
        role: row.role,
        accountType: row.account_type,
        status: row.status,
        wholesaleApproved,
      },
      isAdminActive: row.role === "ADMIN" && row.admin_is_active === 1,
      adminRole: row.admin_role,
      staffScope,
      wholesaleApplication,
    };

    c.set("auth", auth);
  } catch {
    c.set("auth", null);
  }

  return next();
};

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const auth = c.get("auth");
  if (!auth) {
    return c.json({ ok: false, error: "Authentication required" }, 401);
  }
  return next();
};

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const auth = c.get("auth");
  if (!auth) {
    return c.json({ ok: false, error: "Authentication required" }, 401);
  }
  if (!auth.isAdminActive || auth.user.role !== "ADMIN") {
    return c.json({ ok: false, error: "Administrator access required" }, 403);
  }
  return next();
};

export function requireAdminScope(
  allowedScopes: Array<"SUPER_ADMIN" | "MANAGER" | "INVENTORY_STAFF" | "ORDER_STAFF">,
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const auth = c.get("auth");
    if (!auth) {
      return c.json({ ok: false, error: "Authentication required" }, 401);
    }
    if (!auth.isAdminActive || auth.user.role !== "ADMIN") {
      return c.json({ ok: false, error: "Administrator access required" }, 403);
    }
    const scope = auth.staffScope ?? "SUPER_ADMIN";
    if (scope === "SUPER_ADMIN" || allowedScopes.includes(scope)) {
      return next();
    }
    return c.json(
      { ok: false, error: `Insufficient permissions for staff role (${scope})` },
      403,
    );
  };
}
