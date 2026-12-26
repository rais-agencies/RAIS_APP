import {
  DEFAULT_STOREFRONT_SETTINGS,
  type StorefrontSettingsConfig,
} from "@rais/shared";

interface StorefrontSettingsRow {
  show_best_sellers: number;
  best_sellers_title: string | null;
  show_deal_of_the_day: number;
  deal_of_day_title: string | null;
  deal_of_day_subtitle: string | null;
  deal_of_day_badge: string | null;
  deal_of_day_valid_until: string | null;
  updated_at: string | null;
}

export async function getStorefrontSettings(
  db: D1Database,
): Promise<StorefrontSettingsConfig> {
  try {
    const row = await db
      .prepare(
        `SELECT show_best_sellers, best_sellers_title,
                show_deal_of_the_day, deal_of_day_title, deal_of_day_subtitle,
                deal_of_day_badge, deal_of_day_valid_until, updated_at
         FROM storefront_settings
         WHERE id = 1
         LIMIT 1`,
      )
      .first<StorefrontSettingsRow>();

    if (!row) {
      return { ...DEFAULT_STOREFRONT_SETTINGS };
    }

    return {
      showBestSellers: row.show_best_sellers === 1,
      bestSellersTitle:
        row.best_sellers_title?.trim() || DEFAULT_STOREFRONT_SETTINGS.bestSellersTitle,
      showDealOfTheDay: row.show_deal_of_the_day === 1,
      dealOfDayTitle:
        row.deal_of_day_title?.trim() || DEFAULT_STOREFRONT_SETTINGS.dealOfDayTitle,
      dealOfDaySubtitle:
        row.deal_of_day_subtitle?.trim() ||
        DEFAULT_STOREFRONT_SETTINGS.dealOfDaySubtitle,
      dealOfDayBadge:
        row.deal_of_day_badge?.trim() || DEFAULT_STOREFRONT_SETTINGS.dealOfDayBadge,
      dealOfDayValidUntil: row.deal_of_day_valid_until?.trim() || null,
      updatedAt: row.updated_at ?? undefined,
    };
  } catch {
    return { ...DEFAULT_STOREFRONT_SETTINGS };
  }
}

export async function updateStorefrontSettings(
  db: D1Database,
  input: StorefrontSettingsConfig,
): Promise<StorefrontSettingsConfig> {
  const validUntil = input.dealOfDayValidUntil?.trim() || null;

  await db
    .prepare(
      `INSERT INTO storefront_settings (
         id, show_best_sellers, best_sellers_title,
         show_deal_of_the_day, deal_of_day_title, deal_of_day_subtitle,
         deal_of_day_badge, deal_of_day_valid_until, updated_at
       ) VALUES (
         1, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       )
       ON CONFLICT(id) DO UPDATE SET
         show_best_sellers = excluded.show_best_sellers,
         best_sellers_title = excluded.best_sellers_title,
         show_deal_of_the_day = excluded.show_deal_of_the_day,
         deal_of_day_title = excluded.deal_of_day_title,
         deal_of_day_subtitle = excluded.deal_of_day_subtitle,
         deal_of_day_badge = excluded.deal_of_day_badge,
         deal_of_day_valid_until = excluded.deal_of_day_valid_until,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    )
    .bind(
      input.showBestSellers ? 1 : 0,
      input.bestSellersTitle.trim(),
      input.showDealOfTheDay ? 1 : 0,
      input.dealOfDayTitle.trim(),
      input.dealOfDaySubtitle.trim(),
      input.dealOfDayBadge.trim(),
      validUntil,
    )
    .run();

  return getStorefrontSettings(db);
}

/**
 * Clears the local Cloudflare edge cache entry for /api/v1/storefront/home
 * after merchandising or product changes. Safe no-op in tests.
 */
export async function purgeStorefrontHomeCache(requestUrl: string): Promise<void> {
  try {
    const cfCaches = (globalThis as unknown as { caches?: { default?: Cache } })
      .caches;
    if (!cfCaches?.default) return;
    const origin = new URL(requestUrl).origin;
    await Promise.allSettled([
      cfCaches.default.delete(new Request(`${origin}/api/v1/storefront/home`, { method: "GET" })),
      cfCaches.default.delete(
        new Request(`${origin}/api/v1/catalog/products?tag=deal_of_day&page=1&limit=12`, {
          method: "GET",
        }),
      ),
    ]);
  } catch {
    // Ignore outside Cloudflare runtime
  }
}
