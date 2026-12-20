import { Hono } from "hono";
import { z } from "zod";
import { requireAuth } from "../middleware/auth";
import type { AppEnv } from "../types";

export const paymentRoutes = new Hono<AppEnv>();

paymentRoutes.get("/config", (c) => {
  const appEnv = c.env.APP_ENV ?? "development";
  return c.json({
    ok: true,
    data: {
      methods: [
        {
          id: "COD",
          label: "Cash or UPI on Delivery",
          description: "Pay cash or scan UPI (9347453135@ybl) at verified delivery handover.",
          enabled: true,
          mode: "LIVE",
        },
        ...(appEnv !== "production"
          ? [
              {
                id: "MANUAL_TEST",
                label: "Pay Later / Depot Confirmation",
                description:
                  "Places your order for phone & dispatch verification before payment collection.",
                enabled: true,
                mode: "TEST",
              },
            ]
          : []),
        {
          id: "RAZORPAY",
          label: "Online UPI, Cards & NetBanking",
          description: "Online instant checkout is currently unavailable; please pay on delivery or via RAIS depot confirmation.",
          enabled: false,
          mode: "UNCONFIGURED",
        },
      ],
    },
  });
});

const verifySchema = z.object({
  orderId: z.string().trim().min(1),
  provider: z.enum(["COD", "MANUAL_TEST", "RAZORPAY", "CASHFREE"]),
});

/**
 * Payment verification boundary:
 * Customers can NEVER self-verify or mark COD / MANUAL_TEST orders as PAID from the browser.
 * Online gateways require backend HMAC signature verification with secret merchant keys.
 */
paymentRoutes.post("/verify", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: "Invalid payment verification request" }, 400);
  }

  if (
    parsed.data.provider === "COD" ||
    parsed.data.provider === "MANUAL_TEST"
  ) {
    return c.json(
      {
        ok: false,
        error:
          "Customers cannot mark COD or Manual/Test payments as PAID. Payment confirmation is restricted to verified gateway webhooks or authorized RAIS administrators.",
      },
      403,
    );
  }

  return c.json(
    {
      ok: false,
      error: `${parsed.data.provider} gateway credentials are not configured in this environment.`,
    },
    501,
  );
});
