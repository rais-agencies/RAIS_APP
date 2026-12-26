-- RAIS Agencies — Storefront Section Merchandising & Deal of the Day Controls
-- Migration 0005: Configurable Best Sellers & Deal of the Day Sections + Product Deal Flag

ALTER TABLE products ADD COLUMN is_deal_of_day INTEGER NOT NULL DEFAULT 0 CHECK (is_deal_of_day IN (0, 1));
CREATE INDEX IF NOT EXISTS idx_products_deal_of_day ON products (is_deal_of_day, is_active);

CREATE TABLE IF NOT EXISTS storefront_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  show_best_sellers INTEGER NOT NULL DEFAULT 1 CHECK (show_best_sellers IN (0, 1)),
  best_sellers_title TEXT NOT NULL DEFAULT 'Best Sellers',
  show_deal_of_the_day INTEGER NOT NULL DEFAULT 1 CHECK (show_deal_of_the_day IN (0, 1)),
  deal_of_day_title TEXT NOT NULL DEFAULT 'Deal of the Day',
  deal_of_day_subtitle TEXT NOT NULL DEFAULT 'Special trade & kitchen pack offers on fast-moving SKUs',
  deal_of_day_badge TEXT NOT NULL DEFAULT 'DEAL OF THE DAY',
  deal_of_day_valid_until TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT OR IGNORE INTO storefront_settings (id) VALUES (1);
