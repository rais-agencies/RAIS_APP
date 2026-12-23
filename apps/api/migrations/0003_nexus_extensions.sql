-- RAIS Agencies (NEXUS v2 Extensions)
-- Migration 0003: Product Variants, GST Metadata, Price Groups, Promotions, Notifications, Recently Viewed, Synonyms, AI Logs & Returns

ALTER TABLE products ADD COLUMN variant_group_id TEXT;
ALTER TABLE products ADD COLUMN variant_label TEXT;
ALTER TABLE products ADD COLUMN hsn_code TEXT;
ALTER TABLE products ADD COLUMN gst_rate_bps INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_products_variant_group ON products (variant_group_id);

ALTER TABLE product_prices ADD COLUMN price_group_id TEXT;
CREATE INDEX IF NOT EXISTS idx_product_prices_group ON product_prices (price_group_id, is_active);

CREATE TABLE IF NOT EXISTS customer_price_groups (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  default_discount_pct REAL NOT NULL DEFAULT 0 CHECK (default_discount_pct >= 0 AND default_discount_pct <= 50),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS user_price_group_members (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  price_group_id TEXT NOT NULL REFERENCES customer_price_groups(id) ON DELETE CASCADE,
  assigned_by TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS customer_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  ui_language TEXT NOT NULL DEFAULT 'en' CHECK (ui_language IN ('en', 'te', 'hi')),
  theme_mode TEXT NOT NULL DEFAULT 'light' CHECK (theme_mode IN ('light', 'dark')),
  notif_orders INTEGER NOT NULL DEFAULT 1 CHECK (notif_orders IN (0, 1)),
  notif_offers INTEGER NOT NULL DEFAULT 1 CHECK (notif_offers IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS promotions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  badge_text TEXT NOT NULL DEFAULT 'LIMITED OFFER',
  image_url TEXT,
  target_url TEXT NOT NULL DEFAULT '/catalog?tag=offers',
  cta_label TEXT NOT NULL DEFAULT 'Explore Offer',
  terms_text TEXT NOT NULL DEFAULT 'Valid while depot stocks last. Standard delivery rules apply.',
  fulfilment_scope TEXT NOT NULL DEFAULT 'ALL' CHECK (fulfilment_scope IN ('ALL', 'NATIONAL_PACKAGING', 'LOCAL_FROZEN')),
  starts_at TEXT,
  ends_at TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_promotions_active ON promotions (is_active, sort_order);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'ORDER' CHECK (category IN ('ORDER', 'ACCOUNT', 'OFFER', 'SYSTEM')),
  action_url TEXT,
  is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications (user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS device_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
  fcm_token TEXT NOT NULL UNIQUE,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS recently_viewed (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  viewed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_recently_viewed_user_time ON recently_viewed (user_id, viewed_at DESC);

CREATE TABLE IF NOT EXISTS search_synonyms (
  id TEXT PRIMARY KEY,
  term TEXT NOT NULL,
  canonical_terms_csv TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_chat_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  session_key TEXT NOT NULL,
  user_message TEXT NOT NULL,
  detected_intent TEXT,
  matched_product_ids_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_ai_chat_logs_created ON ai_chat_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS order_returns (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED')),
  admin_notes TEXT,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_order_returns_order ON order_returns (order_id);
CREATE INDEX IF NOT EXISTS idx_order_returns_user ON order_returns (user_id, created_at DESC);
