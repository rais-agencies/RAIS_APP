import type { CartItemView, CartSummaryResponse } from "@rais/shared";

const KEEP_UPPER_WORDS = new Set([
  "BBQ",
  "B2B",
  "QSR",
  "PET",
  "HDPE",
  "LDPE",
  "PVC",
  "GSM",
  "ITC",
  "MRP",
  "UHT",
  "ML",
  "KG",
  "PCS",
]);

/**
 * Normalizes noisy all-caps catalog titles (including lowercase unit tokens like 1kg)
 * into clean storefront title case while preserving real brand/material acronyms.
 */
export function formatProductDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return raw;
  const letters = cleaned.replace(/[^a-zA-Z]/g, "");
  const upperCount = (cleaned.match(/[A-Z]/g) || []).length;
  if (letters.length >= 6 && upperCount / letters.length >= 0.85) {
    return cleaned
      .split(" ")
      .map((word) => {
        const bare = word.replace(/[()]/g, "");
        if (KEEP_UPPER_WORDS.has(bare)) return word;
        if (
          /^\(?(\d+(?:\.\d+)?)(KG|G|GM|ML|L|LTR|MM|CM|INCH|PCS)\)?$/i.test(
            word,
          )
        ) {
          return word.toLowerCase();
        }
        if (bare.length <= 2) return word;
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(" ");
  }
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/** Standardizes unit casing (`KG` -> `kg`, `PACKET` -> `Pack`). */
export function formatPackLabel(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\bKGS?\b/gi, "kg")
    .replace(/\bGMS?\b/gi, "g")
    .replace(/\bML\b/gi, "ml")
    .replace(/\bLTR?\b/gi, "L")
    .replace(/\bPCS\b/gi, "pcs")
    .replace(/\bPACKET\b/gi, "Pack");
}

/** Flattens cart fulfilment groups and returns item lookup + live quantity map by productId. */
export function getCartQuantityMap(
  cart: CartSummaryResponse | null,
): Map<string, CartItemView> {
  const map = new Map<string, CartItemView>();
  if (!cart) return map;
  for (const item of cart.packagingGroup.items) {
    map.set(item.productId, item);
  }
  for (const item of cart.frozenGroup.items) {
    map.set(item.productId, item);
  }
  return map;
}

/** Collects up to `max` distinct cart item image URLs for the floating cart summary pill. */
export function getCartThumbnails(
  cart: CartSummaryResponse | null,
  max = 2,
): string[] {
  if (!cart) return [];
  const urls: string[] = [];
  for (const item of [...cart.packagingGroup.items, ...cart.frozenGroup.items]) {
    if (item.imageUrl && !urls.includes(item.imageUrl)) {
      urls.push(item.imageUrl);
      if (urls.length >= max) return urls;
    }
  }
  return urls;
}
