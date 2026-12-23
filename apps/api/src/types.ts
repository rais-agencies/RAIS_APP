import type { AuthUser, WholesaleApplicationSummary } from "@rais/shared";

export interface Env {
  DB: D1Database;
  AI?: {
    run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
  };
  MEDIA_BUCKET?: R2Bucket;
  APP_ENV?: string;
  CORS_ORIGIN?: string;
}

export interface AuthContext {
  sessionId: string;
  user: AuthUser;
  isAdminActive: boolean;
  adminRole:
    | "SUPER_ADMIN"
    | "OPERATIONS"
    | "CATALOG_MANAGER"
    | "MANAGER"
    | "INVENTORY_STAFF"
    | "ORDER_STAFF"
    | null;
  staffScope?: "SUPER_ADMIN" | "MANAGER" | "INVENTORY_STAFF" | "ORDER_STAFF";
  wholesaleApplication: WholesaleApplicationSummary | null;
}

export type AppEnv = {
  Bindings: Env;
  Variables: {
    auth: AuthContext | null;
  };
};
