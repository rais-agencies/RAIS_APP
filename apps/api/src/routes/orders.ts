import { Hono } from "hono";
import { z } from "zod";
import { INDIAN_PINCODE_REGEX } from "@rais/shared";
import { getClientIpHash } from "../lib/audit";
import { requireAuth } from "../middleware/auth";
import {
  createOrderFromCart,
  getOrderDetail,
  listUserOrders,
  reorderToCart,
} from "../services/orders";
import {
  buildOrderInvoice,
  createOrderReturnRequest,
} from "../services/nexus";
import type { AppEnv } from "../types";

export const orderRoutes = new Hono<AppEnv>();

orderRoutes.use("*", requireAuth);

const createOrderSchema = z.object({
  addressId: z.string().trim().min(1).optional(),
  inlineAddress: z
    .object({
      label: z.string().trim().max(40).optional(),
      recipientName: z.string().trim().min(2).max(80),
      phone: z
        .string()
        .trim()
        .regex(/^[6-9][0-9]{9}$/, "Enter a valid 10-digit Indian mobile number"),
      line1: z.string().trim().min(4).max(160),
      line2: z.string().trim().max(120).optional(),
      landmark: z.string().trim().max(100).optional(),
      city: z.string().trim().min(2).max(60),
      district: z.string().trim().min(2).max(60),
      state: z.string().trim().min(2).max(60),
      pincode: z
        .string()
        .trim()
        .regex(INDIAN_PINCODE_REGEX, "Enter a valid 6-digit Indian PIN code"),
    })
    .optional(),
  paymentMethod: z.enum(["COD", "MANUAL_TEST"]),
  couponCode: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(300).optional(),
  checkoutPackagingOnly: z.boolean().optional().default(false),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

orderRoutes.get("/", async (c) => {
  const auth = c.get("auth")!;
  const orders = await listUserOrders(c.env.DB, auth.user.id);
  return c.json({ ok: true, data: { orders } });
});

orderRoutes.get("/:id", async (c) => {
  const auth = c.get("auth")!;
  const id = c.req.param("id");
  const order = await getOrderDetail(c.env.DB, id, auth);
  if (!order) {
    return c.json({ ok: false, error: "Order not found" }, 404);
  }
  return c.json({ ok: true, data: order });
});

orderRoutes.post("/", async (c) => {
  const auth = c.get("auth")!;
  const body = await c.req.json().catch(() => null);
  const parsed = createOrderSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid checkout payload",
        details: parsed.error.flatten(),
      },
      400,
    );
  }

  const idempotencyKey =
    c.req.header("Idempotency-Key")?.trim() ||
    parsed.data.idempotencyKey ||
    crypto.randomUUID();

  const ipHash = await getClientIpHash(c.req.raw);

  try {
    const result = await createOrderFromCart(c.env.DB, {
      auth,
      addressInput: {
        addressId: parsed.data.addressId,
        inlineAddress: parsed.data.inlineAddress,
      },
      paymentMethod: parsed.data.paymentMethod,
      couponCode: parsed.data.couponCode,
      notes: parsed.data.notes,
      checkoutPackagingOnly: parsed.data.checkoutPackagingOnly,
      idempotencyKey,
      ipHash,
    });

    return c.json(
      {
        ok: true,
        data: {
          order: result.order,
          deduplicated: result.deduplicated,
        },
      },
      result.deduplicated ? 200 : 201,
    );
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "Could not create order";
    return c.json({ ok: false, error: msg }, 400);
  }
});

orderRoutes.post("/:id/reorder", async (c) => {
  const auth = c.get("auth")!;
  const orderId = c.req.param("id");
  try {
    const result = await reorderToCart(c.env.DB, orderId, auth);
    return c.json({ ok: true, data: result });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Reorder failed",
      },
      404,
    );
  }
});

orderRoutes.get("/:id/invoice", async (c) => {
  const auth = c.get("auth")!;
  const orderId = c.req.param("id");
  const invoice = await buildOrderInvoice(c.env.DB, orderId, auth);
  if (!invoice) {
    return c.json({ ok: false, error: "Invoice not found" }, 404);
  }
  return c.json({ ok: true, data: invoice });
});

const returnReqSchema = z.object({
  reason: z.string().trim().min(4).max(120),
  details: z.string().trim().max(400).optional(),
});

orderRoutes.post("/:id/return-request", async (c) => {
  const auth = c.get("auth")!;
  const orderId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = returnReqSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Provide a valid return reason",
      },
      400,
    );
  }
  try {
    const created = await createOrderReturnRequest(
      c.env.DB,
      orderId,
      auth.user.id,
      parsed.data.reason,
      parsed.data.details,
    );
    return c.json({ ok: true, data: created }, 201);
  } catch (error) {
    return c.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Return request failed",
      },
      400,
    );
  }
});
