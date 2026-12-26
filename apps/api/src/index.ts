import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import { FULFILMENT_TYPES, INDIAN_PINCODE_REGEX } from "@rais/shared";
import { resolveAuthMiddleware } from "./middleware/auth";
import { rateLimit } from "./middleware/rateLimit";
import { accountRoutes } from "./routes/account";
import { adminRoutes } from "./routes/admin";
import { authRoutes } from "./routes/auth";
import { cartRoutes } from "./routes/cart";
import { orderRoutes } from "./routes/orders";
import { paymentRoutes } from "./routes/payments";
import { wholesaleRoutes } from "./routes/wholesale";
import {
  getCategoryBySlug,
  getProductDetailBySlug,
  getSearchSuggestions,
  getStorefrontHome,
  queryCatalogPage,
  queryCatalogPreview,
  type ViewerPricingContext,
} from "./services/catalog";
import { checkDeliveryByPincode, listVerifiedPincodes } from "./services/delivery";
import {
  getPersonalizedStorefront,
  listActivePromotions,
} from "./services/nexus";
import {
  runGroundedAssistantChat,
  runVisualKeywordSearch,
} from "./services/assistant";
import type { AppEnv } from "./types";

const app = new Hono<AppEnv>();

app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  const path = c.req.path;
  const isSensitiveRoute =
    path.startsWith("/api/v1/auth/") ||
    path.startsWith("/api/v1/me") ||
    path.startsWith("/api/v1/admin") ||
    path.startsWith("/api/v1/orders") ||
    path.startsWith("/api/v1/cart") ||
    path.startsWith("/api/v1/wholesale") ||
    path.startsWith("/api/v1/payments");

  if (isSensitiveRoute || c.get("auth") !== null) {
    c.header("Cache-Control", "private, no-store, max-age=0");
  } else if (
    path.startsWith("/api/v1/storefront/") ||
    path.startsWith("/api/v1/catalog/")
  ) {
    c.header("Vary", "Cookie, Authorization");
  }
});

const ALLOWED_STATIC_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://rais-store.pages.dev",
  "http://localhost",
  "https://localhost",
  "capacitor://localhost",
]);

const PAGES_PREVIEW_ORIGIN_REGEX = /^https:\/\/[a-z0-9-]+\.rais-store\.pages\.dev$/;

app.use("/api/*", async (c, next) => {
  const configuredOrigins = (c.env.CORS_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  const corsMiddleware = cors({
    origin: (requestOrigin) => {
      if (!requestOrigin) return undefined;
      if (
        configuredOrigins.includes(requestOrigin) ||
        ALLOWED_STATIC_ORIGINS.has(requestOrigin) ||
        PAGES_PREVIEW_ORIGIN_REGEX.test(requestOrigin)
      ) {
        return requestOrigin;
      }
      return undefined;
    },
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: [
      "Content-Type",
      "Authorization",
      "Idempotency-Key",
      "X-Cart-Token",
    ],
    exposeHeaders: ["X-Cart-Token", "X-Edge-Cache"],
    credentials: true,
  });
  return corsMiddleware(c, next);
});

app.use("/api/*", resolveAuthMiddleware);

const PUBLIC_EDGE_CACHE_PREFIXES = [
  "/api/v1/storefront/",
  "/api/v1/catalog/",
  "/api/v1/delivery/",
];

app.use("/api/v1/*", async (c, next) => {
  if (c.req.method !== "GET") {
    await next();
    return;
  }

  const path = c.req.path;
  const isCacheablePublicPath = PUBLIC_EDGE_CACHE_PREFIXES.some((prefix) =>
    path.startsWith(prefix),
  );
  if (!isCacheablePublicPath) {
    await next();
    return;
  }

  // Strictly bypass Edge Cache whenever session credentials / cookies are present
  const hasCreds =
    Boolean(c.req.header("Cookie")) ||
    Boolean(c.req.header("Authorization")) ||
    c.get("auth") !== null;
  if (hasCreds) {
    await next();
    return;
  }

  let edgeCache: Cache | null = null;
  try {
    const cfCaches = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
    if (cfCaches?.default) {
      edgeCache = cfCaches.default;
    }
  } catch {
    edgeCache = null;
  }

  const edgeCacheHeader = path.startsWith("/api/v1/storefront/")
    ? "public, max-age=15, s-maxage=15, stale-while-revalidate=30"
    : "public, max-age=30, s-maxage=120, stale-while-revalidate=300";

  const cacheKey = new Request(c.req.url, { method: "GET" });
  if (edgeCache) {
    try {
      const hit = await edgeCache.match(cacheKey);
      if (hit) {
        const headers = new Headers(hit.headers);
        headers.set("X-Edge-Cache", "HIT");
        headers.set("Cache-Control", edgeCacheHeader);
        headers.set("Vary", "Cookie, Authorization");
        return new Response(hit.body, {
          status: hit.status,
          statusText: hit.statusText,
          headers,
        });
      }
    } catch {
      // Fall through cleanly
    }
  }

  await next();

  if (c.res.status === 200 && c.get("auth") === null) {
    c.header("Cache-Control", edgeCacheHeader);
    c.header("Vary", "Cookie, Authorization");
    c.header("X-Edge-Cache", "MISS");
    if (edgeCache) {
      try {
        const cacheHeaders = new Headers(c.res.headers);
        cacheHeaders.delete("Vary");
        cacheHeaders.delete("Set-Cookie");
        cacheHeaders.set(
          "Cache-Control",
          path.startsWith("/api/v1/storefront/")
            ? "public, max-age=15, s-maxage=15"
            : "public, max-age=30, s-maxage=120",
        );
        const toCache = new Response(c.res.clone().body, {
          status: c.res.status,
          headers: cacheHeaders,
        });
        c.executionCtx.waitUntil(edgeCache.put(cacheKey, toCache));
      } catch {
        // Ignored safely in non-Worker Vitest context
      }
    }
  }
});

// Stage 6 Sliding-Window Rate Limiting on High-Sensitivity Endpoints
app.use(
  "/api/v1/auth/login",
  rateLimit({ keyPrefix: "auth-login", maxRequests: 15, windowMs: 60_000 }),
);
app.use(
  "/api/v1/auth/register",
  rateLimit({ keyPrefix: "auth-register", maxRequests: 10, windowMs: 60_000 }),
);
app.use(
  "/api/v1/orders",
  rateLimit({
    keyPrefix: "orders-create",
    maxRequests: 15,
    windowMs: 60_000,
    methods: ["POST"],
  }),
);
app.use(
  "/api/v1/wholesale/apply",
  rateLimit({ keyPrefix: "wholesale-apply", maxRequests: 10, windowMs: 60_000 }),
);
app.use(
  "/api/v1/payments/verify",
  rateLimit({ keyPrefix: "payments-verify", maxRequests: 15, windowMs: 60_000 }),
);
app.use(
  "/api/v1/assistant/chat",
  rateLimit({ keyPrefix: "assistant-chat", maxRequests: 25, windowMs: 60_000 }),
);

function getViewerPricing(
  auth: AppEnv["Variables"]["auth"],
): ViewerPricingContext {
  return {
    wholesaleApproved: Boolean(auth?.user.wholesaleApproved),
    userId: auth?.user.id ?? null,
  };
}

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

// Stage 3 & 4 Identity, Account, Wholesale, Cart, Checkout, Orders & Payments
app.route("/api/v1/auth", authRoutes);
app.route("/api/v1/me", accountRoutes);
app.route("/api/v1/wholesale", wholesaleRoutes);
app.route("/api/v1/admin", adminRoutes);
app.route("/api/v1/cart", cartRoutes);
app.route("/api/v1/orders", orderRoutes);
app.route("/api/v1/payments", paymentRoutes);

app.get("/api/v1/storefront/home", async (c) => {
  try {
    const viewer = getViewerPricing(c.get("auth"));
    const data = await getStorefrontHome(c.env.DB, viewer);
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

app.get("/api/v1/storefront/promotions", async (c) => {
  const promotions = await listActivePromotions(c.env.DB);
  return c.json({ ok: true, data: { items: promotions } });
});

app.get("/api/v1/storefront/personalized", async (c) => {
  try {
    const viewer = getViewerPricing(c.get("auth"));
    const pincode = c.req.query("pincode");
    const data = await getPersonalizedStorefront(c.env.DB, viewer, pincode);
    return c.json({ ok: true, data });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Failed to load personalized feed",
      },
      500,
    );
  }
});

const assistantChatSchema = z.object({
  message: z.string().trim().min(1).max(320),
  pincode: z.string().trim().max(10).optional().nullable(),
  sessionKey: z.string().trim().max(80).optional(),
});

app.post("/api/v1/assistant/chat", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = assistantChatSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { ok: false, error: "Please enter a question for the RAIS Assistant" },
      400,
    );
  }
  try {
    const viewer = getViewerPricing(c.get("auth"));
    const response = await runGroundedAssistantChat(c.env, {
      message: parsed.data.message,
      pincode: parsed.data.pincode,
      viewer,
      sessionKey: parsed.data.sessionKey,
    });
    return c.json({ ok: true, data: response });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Assistant temporarily unavailable",
      },
      500,
    );
  }
});

const visualSearchSchema = z.object({
  imageBase64: z.string().max(2_500_000).optional(),
  hint: z.string().trim().max(80).optional(),
});

app.post("/api/v1/catalog/visual-search", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = visualSearchSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid visual search request" }, 400);
  }
  try {
    const viewer = getViewerPricing(c.get("auth"));
    const data = await runVisualKeywordSearch(c.env, {
      imageBase64: parsed.data.imageBase64,
      hint: parsed.data.hint,
      viewer,
    });
    return c.json({ ok: true, data });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Visual search failed",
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
  brand: z.string().max(80).optional(),
  tag: z
    .enum([
      "all",
      "featured",
      "best_seller",
      "deal_of_day",
      "new_arrival",
      "offers",
    ])
    .optional(),
  availability: z.enum(["all", "in_stock", "priced_only"]).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  deliverableOnly: z
    .union([z.literal("true"), z.literal("1"), z.literal("false"), z.literal("0")])
    .optional(),
  pincode: z.string().max(10).optional(),
  sort: z
    .enum(["popular", "newest", "price_asc", "price_desc", "name_asc"])
    .optional(),
  page: z.coerce.number().int().min(1).max(500).optional(),
  limit: z.coerce.number().int().min(1).max(48).optional(),
});

app.get("/api/v1/catalog/products", async (c) => {
  const parsed = catalogQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: "Invalid catalog filter parameters",
        details: parsed.error.flatten(),
      },
      400,
    );
  }

  try {
    const viewer = getViewerPricing(c.get("auth"));
    const {
      q,
      fulfilment,
      category,
      brand,
      tag,
      availability,
      minPrice,
      maxPrice,
      deliverableOnly,
      pincode,
      sort,
      page,
      limit,
    } = parsed.data;

    const data = await queryCatalogPage(
      c.env.DB,
      {
        q,
        fulfilment,
        categorySlug: category,
        brandSlug: brand,
        tag,
        availability,
        minPricePaise:
          minPrice !== undefined ? Math.round(minPrice * 100) : undefined,
        maxPricePaise:
          maxPrice !== undefined ? Math.round(maxPrice * 100) : undefined,
        deliverableOnly: deliverableOnly === "true" || deliverableOnly === "1",
        pincode,
        sort,
        page,
        limit,
      },
      viewer,
    );

    return c.json({ ok: true, data });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Catalog lookup failed",
      },
      500,
    );
  }
});

app.get("/api/v1/catalog/categories/:slug", async (c) => {
  const slug = c.req.param("slug");
  const parsed = catalogQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      { ok: false, error: "Invalid category filter parameters" },
      400,
    );
  }

  try {
    const category = await getCategoryBySlug(c.env.DB, slug);
    if (!category) {
      return c.json({ ok: false, error: "Category not found" }, 404);
    }

    const viewer = getViewerPricing(c.get("auth"));
    const { q, brand, tag, availability, minPrice, maxPrice, sort, page, limit } =
      parsed.data;

    const catalog = await queryCatalogPage(
      c.env.DB,
      {
        q,
        categorySlug: slug,
        brandSlug: brand,
        tag,
        availability,
        minPricePaise:
          minPrice !== undefined ? Math.round(minPrice * 100) : undefined,
        maxPricePaise:
          maxPrice !== undefined ? Math.round(maxPrice * 100) : undefined,
        sort,
        page,
        limit,
      },
      viewer,
    );

    return c.json({
      ok: true,
      data: {
        category,
        ...catalog,
      },
    });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Failed to load category",
      },
      500,
    );
  }
});

app.get("/api/v1/catalog/products/:slug", async (c) => {
  const slug = c.req.param("slug");
  try {
    const viewer = getViewerPricing(c.get("auth"));
    const product = await getProductDetailBySlug(c.env.DB, slug, viewer);
    if (!product) {
      return c.json({ ok: false, error: "Product not found" }, 404);
    }
    return c.json({ ok: true, data: product });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Failed to load product details",
      },
      500,
    );
  }
});

app.get("/api/v1/catalog/suggestions", async (c) => {
  const q = (c.req.query("q") ?? "").slice(0, 120);
  try {
    const viewer = getViewerPricing(c.get("auth"));
    const data = await getSearchSuggestions(c.env.DB, q, viewer);
    return c.json({ ok: true, data });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Failed to fetch suggestions",
      },
      500,
    );
  }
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
    const viewer = getViewerPricing(c.get("auth"));
    const items = await queryCatalogPreview(
      c.env.DB,
      {
        q: parsed.data.q,
        fulfilment: parsed.data.fulfilment,
        categorySlug: parsed.data.category,
        brandSlug: parsed.data.brand,
        limit: parsed.data.limit,
      },
      viewer,
    );
    return c.json({
      ok: true,
      data: {
        items,
        count: items.length,
        pricingScope: viewer.wholesaleApproved
          ? "WHOLESALE_APPROVED"
          : "PUBLIC_RETAIL_ONLY",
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

app.onError((err, c) => {
  console.error("Unhandled RAIS API error:", err);
  return c.json(
    {
      ok: false,
      error: "Internal server error. Please retry in a moment.",
    },
    500,
  );
});

export default app;
