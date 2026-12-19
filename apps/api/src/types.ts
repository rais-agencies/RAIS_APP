import type { AuthUser, WholesaleApplicationSummary } from "@rais/shared";

export interface Env {
  DB: D1Database;
  APP_ENV?: string;
  CORS_ORIGIN?: string;
}

export interface AuthContext {
  sessionId: string;
  user: AuthUser;
  isAdminActive: boolean;
  adminRole: "SUPER_ADMIN" | "OPERATIONS" | "CATALOG_MANAGER" | null;
  wholesaleApplication: WholesaleApplicationSummary | null;
}

export type AppEnv = {
  Bindings: Env;
  Variables: {
    auth: AuthContext | null;
  };
};
