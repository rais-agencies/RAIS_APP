import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import { FULFILMENT_TYPES, INDIAN_PINCODE_REGEX } from "@rais/shared";
import type { Env } from "./types";
import { checkDeliveryByPincode, listVerifiedPincodes } from "./services/delivery";
import { getStorefrontHome, queryCatalogPreview } from "./services/catalog";

const app = new Hono<{ Bindings: Env }>();

app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
});

app.use("/api/*", async (c, next) => {
  const origin = c.env.CORS_ORIGIN ?? "http://localhost:5173";
  const corsMiddleware = cors({
    origin: [origin, "http://127.0.0.1:5173"],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
    credentials: true,
  });
  return corsMiddleware(c, next);
});

app.get("/api/v1/health", async (c) => {
  try {
    const dbCheck = await c.env.DB.prepare(
      "SELECT COUNT(*) AS table_count FROM sqlite_master WHERE type = 'table'",
    ).first<{ table_count: number }>();

    return c.json({
      ok: true,
      service: "rais-agencies-api",
      environment: c.env.APP_ENV ?? "development",
      database: {
        connected: true,
        tableCount: Number(dbCheck?.table_count ?? 0),
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return c.json(
      {
        ok: false,
        service: "rais-agencies-api",
        database: { connected: false },
        error: error instanceof Error ? error.message : "Database unavailable",
      },
      500,
    );
  }
});

app.get("/api/v1/storefront/home", async (c) => {
  try {
    const data = await getStorefrontHome(c.env.DB);
    return c.json({ ok: true, data });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Failed to load storefront",
      },
      500,
    );
  }
});

const catalogQuerySchema = z.object({
  q: z.string().max(120).optional(),
  fulfilment: z
    .enum([
      "ALL",
      FULFILMENT_TYPES.NATIONAL_PACKAGING,
      FULFILMENT_TYPES.LOCAL_FROZEN,
    ])
    .optional(),
  category: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(60).optional(),
});

app.get("/api/v1/catalog/preview", async (c) => {
  const parsed = catalogQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: "Invalid catalog query parameters",
        details: parsed.error.flatten(),
      },
      400,
    );
  }

  try {
    const items = await queryCatalogPreview(c.env.DB, {
      q: parsed.data.q,
      fulfilment: parsed.data.fulfilment,
      categorySlug: parsed.data.category,
      limit: parsed.data.limit,
    });
    return c.json({
      ok: true,
      data: {
        items,
        count: items.length,
        pricingScope: "PUBLIC_RETAIL_ONLY",
      },
    });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Catalog lookup failed",
      },
      500,
    );
  }
});

const deliveryCheckSchema = z.object({
  pincode: z
    .string()
    .trim()
    .regex(INDIAN_PINCODE_REGEX, "Enter a valid 6-digit Indian PIN code"),
});

app.get("/api/v1/delivery/check", async (c) => {
  const parsed = deliveryCheckSchema.safeParse({
    pincode: c.req.query("pincode") ?? "",
  });

  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          "Enter a valid 6-digit Indian PIN code",
      },
      400,
    );
  }

  try {
    const result = await checkDeliveryByPincode(c.env.DB, parsed.data.pincode);
    return c.json({ ok: true, data: result });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to verify PIN code",
      },
      500,
    );
  }
});

app.get("/api/v1/delivery/pincodes", async (c) => {
  try {
    const items = await listVerifiedPincodes(c.env.DB);
    return c.json({ ok: true, data: { items } });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to load verified PIN codes",
      },
      500,
    );
  }
});

app.notFound((c) =>
  c.json(
    {
      ok: false,
      error: "API route not found",
    },
    404,
  ),
);

export default app;
