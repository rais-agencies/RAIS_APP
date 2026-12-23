import type {
  AssistantChatResponse,
  AssistantQuickAction,
  CatalogPreviewItem,
} from "@rais/shared";
import { generateId } from "../lib/crypto";
import type { Env } from "../types";
import {
  queryCatalogItemsByIds,
  queryCatalogPage,
  type ViewerPricingContext,
} from "./catalog";
import { checkDeliveryByPincode } from "./delivery";

function formatInrShort(paise: number | null): string {
  if (paise === null) return "Quote";
  return `₹${(paise / 100).toFixed(paise % 100 === 0 ? 0 : 2)}`;
}

function parseMaxPricePaise(message: string): number | undefined {
  const match = message.match(
    /(?:under|below|less\s*than|within|max(?:imum)?|up\s*to)\s*(?:rs\.?|inr|₹)?\s*(\d{2,5})/i,
  );
  if (!match) return undefined;
  const rupees = Number(match[1]);
  return Number.isFinite(rupees) && rupees > 0 ? Math.round(rupees * 100) : undefined;
}

function extractInlinePincode(message: string): string | null {
  const match = message.match(/\b([1-9][0-9]{5})\b/);
  return match?.[1] ?? null;
}

interface ParsedAssistantIntent {
  intent: string;
  keywords: string[];
  fulfilment?: "ALL" | "NATIONAL_PACKAGING" | "LOCAL_FROZEN";
  categoryHint?: string;
  maxPricePaise?: number;
  deliverableFilter: boolean;
}

const INTENT_RULES: Array<{
  pattern: RegExp;
  intent: string;
  keywords: string[];
  fulfilment?: "ALL" | "NATIONAL_PACKAGING" | "LOCAL_FROZEN";
}> = [
  {
    pattern: /\b(repeat|previous\s*order|last\s*order|reorder)\b/i,
    intent: "repeat_order",
    keywords: [],
  },
  {
    pattern: /\b(new\s*cafe|cafe\s*setup|burger\s*cafe|restaurant\s*suppl|food\s*packaging|for\s*burger|burger\s*packaging|packaging\s*for)\b/i,
    intent: "business_bundle",
    keywords: ["pizza box", "burger box", "fries", "mayonnaise", "mojito", "butter paper"],
  },
  {
    pattern: /\b(pizza\s*box|pizza\s*packaging|pizza\s*liner|butter\s*paper)\b/i,
    intent: "pizza_packaging",
    keywords: ["pizza box", "butter paper", "oregano"],
    fulfilment: "NATIONAL_PACKAGING",
  },
  {
    pattern: /\b(burger\s*box|clamshell|bucket|container|cup|tissue)\b/i,
    intent: "burger_packaging",
    keywords: ["burger box", "bucket", "container", "cup"],
    fulfilment: "NATIONAL_PACKAGING",
  },
  {
    pattern: /\b(momo|momos|dumpling)\b/i,
    intent: "frozen_momos",
    keywords: ["momos", "momo"],
    fulfilment: "LOCAL_FROZEN",
  },
  {
    pattern: /\b(fries|french\s*fries|chips|finger\s*chips)\b/i,
    intent: "french_fries",
    keywords: ["french fries", "fries"],
    fulfilment: "LOCAL_FROZEN",
  },
  {
    pattern: /\b(nugget|chicken|patty|popcorn|strips|wings)\b/i,
    intent: "frozen_chicken",
    keywords: ["chicken", "nuggets", "strips", "patty"],
    fulfilment: "LOCAL_FROZEN",
  },
  {
    pattern: /\b(cheese|mozzarella|paneer|cream|butter|sweet\s*corn)\b/i,
    intent: "cheese_dairy",
    keywords: ["mozzarella", "cheese", "paneer", "cream"],
    fulfilment: "LOCAL_FROZEN",
  },
  {
    pattern: /\b(ice\s*cream|dessert|tub|vanilla|chocolate)\b/i,
    intent: "ice_cream",
    keywords: ["ice cream", "tub", "chocolate"],
    fulfilment: "LOCAL_FROZEN",
  },
  {
    pattern: /\b(fish|seafood|prawn)\b/i,
    intent: "frozen_seafood",
    keywords: ["fish", "prawns"],
    fulfilment: "LOCAL_FROZEN",
  },
  {
    pattern: /\b(mayo|mayonnaise|ketchup|sauce|schezwan|chilli|dip)\b/i,
    intent: "sauces_dips",
    keywords: ["mayonnaise", "ketchup", "sauce"],
    fulfilment: "NATIONAL_PACKAGING",
  },
  {
    pattern: /\b(syrup|mojito|crush|mocktail|drink)\b/i,
    intent: "syrups_crushes",
    keywords: ["mojito", "syrup", "crush"],
    fulfilment: "NATIONAL_PACKAGING",
  },
];

function analyzePrompt(message: string): ParsedAssistantIntent {
  const maxPricePaise = parseMaxPricePaise(message);
  const deliverableFilter = /\b(deliver|delivery|pincode|pin\s*code|near\s*me|available\s*for)\b/i.test(
    message,
  );

  for (const rule of INTENT_RULES) {
    if (rule.pattern.test(message)) {
      return {
        intent: rule.intent,
        keywords: rule.keywords,
        fulfilment: rule.fulfilment,
        maxPricePaise,
        deliverableFilter,
      };
    }
  }

  const cleanedWords = message
    .toLowerCase()
    .replaceAll(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        ![
          "find",
          "show",
          "want",
          "need",
          "under",
          "below",
          "what",
          "products",
          "product",
          "suggest",
          "please",
          "with",
          "from",
          "deliver",
          "delivery",
          "pincode",
          "available",
        ].includes(w),
    );

  return {
    intent: "product_search",
    keywords: cleanedWords.slice(0, 4),
    maxPricePaise,
    deliverableFilter,
  };
}

export async function runGroundedAssistantChat(
  env: Env,
  params: {
    message: string;
    pincode?: string | null;
    viewer: ViewerPricingContext;
    sessionKey?: string;
  },
): Promise<AssistantChatResponse> {
  const cleanMessage = params.message.trim();
  const parsedIntent = analyzePrompt(cleanMessage);
  const requestedPin =
    extractInlinePincode(cleanMessage) ??
    (params.pincode && /^[1-9][0-9]{5}$/.test(params.pincode.trim())
      ? params.pincode.trim()
      : null);

  const deliveryCheck = requestedPin
    ? await checkDeliveryByPincode(env.DB, requestedPin).catch(() => null)
    : null;
  const frozenEligible = deliveryCheck ? deliveryCheck.frozen.eligible : null;

  let items: CatalogPreviewItem[] = [];
  let effectiveIntent = parsedIntent.intent;
  const quickActions: AssistantQuickAction[] = [];

  if (parsedIntent.intent === "repeat_order") {
    if (!params.viewer.userId) {
      return {
        reply:
          "Please sign in to view and repeat your previous orders automatically. Once logged in, I can load your last order items right here for one-tap cart addition.",
        intent: "repeat_order_auth_required",
        aiPowered: false,
        pincodeEvaluated: requestedPin,
        frozenEligible,
        items: [],
        quickActions: [{ label: "Sign In to Account", to: "/login?next=/assistant" }],
      };
    }

    const lastOrder = await env.DB.prepare(
      `SELECT id, order_number FROM orders WHERE user_id = ? AND status != 'CANCELLED' ORDER BY created_at DESC LIMIT 1`,
    )
      .bind(params.viewer.userId)
      .first<{ id: string; order_number: string }>()
      .catch(() => null);

    if (!lastOrder) {
      return {
        reply:
          "You don't have a completed order on this account yet. Tell me what you serve—such as burgers, pizzas, momos, or fries—and I can build your first starter basket.",
        intent: "repeat_order_empty",
        aiPowered: false,
        pincodeEvaluated: requestedPin,
        frozenEligible,
        items: [],
        quickActions: [{ label: "Browse All Categories", to: "/catalog" }],
      };
    }

    const orderItems = await env.DB.prepare(
      `SELECT product_id FROM order_items WHERE order_id = ? LIMIT 8`,
    )
      .bind(lastOrder.id)
      .all<{ product_id: string }>()
      .catch(() => ({ results: [] as Array<{ product_id: string }> }));

    items = await queryCatalogItemsByIds(
      env.DB,
      orderItems.results.map((r) => r.product_id),
      params.viewer,
    );

    quickActions.push({
      label: `View Order ${lastOrder.order_number}`,
      to: `/orders/${lastOrder.id}`,
    });
  } else {
    // Grounded database queries scoped strictly by viewer permissions & active zone
    const fulfilScope =
      deliveryCheck && !deliveryCheck.frozen.eligible && parsedIntent.deliverableFilter
        ? "NATIONAL_PACKAGING"
        : parsedIntent.fulfilment ?? "ALL";

    if (parsedIntent.keywords.length === 0) {
      const res = await queryCatalogPage(
        env.DB,
        {
          fulfilment: fulfilScope,
          maxPricePaise: parsedIntent.maxPricePaise,
          availability: "in_stock",
          sort: parsedIntent.maxPricePaise ? "price_asc" : "popular",
          limit: 6,
        },
        params.viewer,
      );
      items = res.items;
    } else {
      const gathered = new Map<string, CatalogPreviewItem>();
      for (const kw of parsedIntent.keywords.slice(0, 4)) {
        const res = await queryCatalogPage(
          env.DB,
          {
            q: kw,
            fulfilment: fulfilScope,
            maxPricePaise: parsedIntent.maxPricePaise,
            availability: "all",
            sort: parsedIntent.maxPricePaise ? "price_asc" : "popular",
            limit: parsedIntent.keywords.length > 2 ? 2 : 6,
          },
          params.viewer,
        );
        for (const item of res.items) {
          if (!gathered.has(item.id)) gathered.set(item.id, item);
        }
      }
      items = Array.from(gathered.values()).slice(0, 6);
    }
  }

  // Enforce strict visibility filter if outside 50 km frozen radius
  if (deliveryCheck && !deliveryCheck.frozen.eligible && items.some((i) => i.fulfilmentType === "LOCAL_FROZEN")) {
    items = items.filter((i) => i.fulfilmentType === "NATIONAL_PACKAGING");
    if (quickActions.every((a) => !a.to.includes("NATIONAL_PACKAGING"))) {
      quickActions.push({
        label: "Shop Pan-India Packaging",
        to: "/catalog?fulfilment=NATIONAL_PACKAGING",
      });
    }
  }

  if (quickActions.length === 0) {
    quickActions.push({ label: "Explore Catalogue", to: "/catalog" });
    if (parsedIntent.intent === "burger_packaging" || parsedIntent.intent === "business_bundle") {
      quickActions.push({ label: "Wholesale B2B Pricing", to: "/wholesale" });
    }
  }

  let aiPowered = false;
  let replyText = "";

  // Attempt Cloudflare Workers AI strictly grounded on retrieved items
  if (env.AI && items.length > 0) {
    try {
      const groundedCatalogSummary = items.map((item) => {
        const secondSlab =
          item.bulkSlabs && item.bulkSlabs.length > 1
            ? item.bulkSlabs[1]
            : undefined;
        return {
          name: item.name,
          brand: item.brandName ?? "RAIS",
          packSize: item.packSize,
          priceInr: formatInrShort(item.promoPricePaise ?? item.retailPricePaise),
          inStock: item.stockStatus === "IN_STOCK",
          deliveryZone:
            item.fulfilmentType === "LOCAL_FROZEN"
              ? "Rayachoty 50 km Cold Chain"
              : "Pan-India Courier",
          bulkSlab: secondSlab
            ? `${secondSlab.minQty}+ at ${formatInrShort(secondSlab.unitPricePaise)}`
            : null,
        };
      });

      const zoneSummary = deliveryCheck
        ? `Customer active PIN is ${deliveryCheck.pincode} (${deliveryCheck.location?.city ?? "India"}): packaging=${deliveryCheck.packaging.serviceable}, frozen50kmEligible=${deliveryCheck.frozen.eligible}.`
        : "Customer has not verified a PIN yet; remind politely that Frozen requires 50 km Rayachoty zone while Packaging ships across India.";

      const aiRes = (await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
        messages: [
          {
            role: "system",
            content:
              "You are the RAIS Agencies Shopping Consultant in Rayachoty, India. Reply in 2-4 crisp sentences strictly using ONLY the verified catalog JSON provided. Mention exact INR prices and whether items ship Pan-India vs 50 km local Rayachoty cold chain. Never invent items or prices.",
          },
          {
            role: "user",
            content: `Query: "${cleanMessage}"\nDelivery status: ${zoneSummary}\nVerified D1 products:\n${JSON.stringify(groundedCatalogSummary)}`,
          },
        ],
        max_tokens: 220,
      })) as { response?: string };

      if (aiRes && typeof aiRes.response === "string" && aiRes.response.trim().length > 12) {
        replyText = aiRes.response.trim();
        aiPowered = true;
      }
    } catch {
      aiPowered = false;
    }
  }

  if (!replyText) {
    if (items.length === 0) {
      replyText = requestedPin && deliveryCheck && !deliveryCheck.frozen.eligible
        ? `PIN ${requestedPin} (${deliveryCheck.location?.city ?? "outside Rayachoty"}) is eligible for Pan-India Packaging only — frozen snacks are restricted within 50 km of Rayachoty. Try searching pizza boxes, burger boxes, sauces, or syrups.`
        : `I checked our live RAIS inventory and didn't find priced matches for "${cleanMessage}". Try asking for French Fries, Chicken Momos, Pizza Boxes, or items under ₹400.`;
    } else {
      const zoneNote = deliveryCheck
        ? deliveryCheck.frozen.eligible
          ? ` For PIN ${deliveryCheck.pincode}, both 50 km Rayachoty Cold-Chain frozen items and Pan-India packaging are deliverable.`
          : ` For PIN ${deliveryCheck.pincode}, Pan-India packaging items are ready to ship nationwide (frozen items stay restricted to 50 km around Rayachoty).`
        : "";

      const highlightList = items
        .slice(0, 3)
        .map(
          (i) =>
            `${i.name} (${formatInrShort(i.promoPricePaise ?? i.retailPricePaise)}, ${i.stockStatus === "IN_STOCK" ? "In Stock" : "Check Stock"})`,
        )
        .join("; ");

      replyText = `Here ${items.length === 1 ? "is" : "are"} ${items.length} verified RAIS catalogue match${items.length === 1 ? "" : "es"} including ${highlightList}.${zoneNote} Tap any card below to add straight to your cart.`;
    }
  }

  // Persist interaction audit cleanly
  try {
    await env.DB.prepare(
      `INSERT INTO ai_chat_logs (id, user_id, session_key, user_message, detected_intent, matched_product_ids_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        generateId("ai"),
        params.viewer.userId ?? null,
        params.sessionKey ?? "web",
        cleanMessage.slice(0, 300),
        effectiveIntent,
        JSON.stringify(items.map((i) => i.id)),
      )
      .run();
  } catch {
    // Non-blocking audit log
  }

  return {
    reply: replyText,
    intent: effectiveIntent,
    aiPowered,
    pincodeEvaluated: requestedPin,
    frozenEligible,
    items,
    quickActions,
  };
}

export async function runVisualKeywordSearch(
  env: Env,
  params: {
    imageBase64?: string;
    hint?: string;
    viewer: ViewerPricingContext;
  },
): Promise<{
  aiVisionAvailable: boolean;
  extractedKeywords: string[];
  note: string;
  items: CatalogPreviewItem[];
}> {
  let keywords: string[] = [];
  let aiVisionAvailable = false;

  if (env.AI && params.imageBase64) {
    try {
      const cleanedB64 = params.imageBase64.replace(/^data:image\/\w+;base64,/, "");
      const bytes = Uint8Array.from(atob(cleanedB64.slice(0, 1_500_000)), (ch) =>
        ch.charCodeAt(0),
      );
      const visionOut = (await env.AI.run("@cf/llava-hf/llava-1.5-7b-hf", {
        image: Array.from(bytes),
        prompt:
          "Identify the food product or packaging item in 2-4 simple store search words only (e.g., french fries, pizza box, burger box, mayonnaise, mozzarella cheese, momos, paper cup).",
        max_tokens: 30,
      })) as { description?: string; response?: string };

      const text = (visionOut?.description ?? visionOut?.response ?? "").trim();
      if (text) {
        keywords = text
          .toLowerCase()
          .replaceAll(/[^a-z0-9\s]/g, " ")
          .split(/\s+/)
          .filter((w) => w.length >= 3)
          .slice(0, 3);
        aiVisionAvailable = keywords.length > 0;
      }
    } catch {
      aiVisionAvailable = false;
    }
  }

  if (keywords.length === 0 && params.hint) {
    keywords = params.hint
      .toLowerCase()
      .replaceAll(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3)
      .slice(0, 3);
  }

  const found = new Map<string, CatalogPreviewItem>();
  for (const kw of keywords.slice(0, 3)) {
    const res = await queryCatalogPage(
      env.DB,
      { q: kw, limit: 6 },
      params.viewer,
    );
    for (const item of res.items) {
      if (!found.has(item.id)) found.set(item.id, item);
    }
  }

  return {
    aiVisionAvailable,
    extractedKeywords: keywords,
    note: aiVisionAvailable
      ? `Matched catalogue items from uploaded photo using keywords: ${keywords.join(", ")}.`
      : keywords.length > 0
        ? `Showing catalogue matches using your photo label "${keywords.join(" ")}" (full vision inference runs automatically on deployed Cloudflare Workers AI).`
        : "Describe the product label (e.g., pizza box, chicken nuggets, mayonnaise) alongside your photo for instant matches.",
    items: Array.from(found.values()).slice(0, 12),
  };
}
