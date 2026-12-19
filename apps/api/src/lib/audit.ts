import { generateId, sha256Hex } from "./crypto";

export async function getClientIpHash(request: Request): Promise<string | null> {
  const rawIp =
    request.headers.get("CF-Connecting-IP") ??
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ??
    null;
  if (!rawIp) return null;
  return sha256Hex(`rais-ip:${rawIp}`);
}

export async function recordAuditLog(
  db: D1Database,
  params: {
    actorUserId: string | null;
    actorRole: string;
    action: string;
    entityType: string;
    entityId: string;
    before?: unknown;
    after?: unknown;
    ipHash?: string | null;
  },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO audit_logs (
        id, actor_user_id, actor_role, action, entity_type, entity_id,
        before_json, after_json, ip_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      generateId("aud"),
      params.actorUserId,
      params.actorRole,
      params.action,
      params.entityType,
      params.entityId,
      params.before !== undefined ? JSON.stringify(params.before) : null,
      params.after !== undefined ? JSON.stringify(params.after) : null,
      params.ipHash ?? null,
    )
    .run();
}
