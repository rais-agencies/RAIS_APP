-- RAIS Agencies — Branded Wholesale/Retail Bill Settings & Customer Khata Ledger
-- Migration 0004: Customizable Invoice/Bill Configuration, Customer Codes, and Khata Balance Ledger

ALTER TABLE users ADD COLUMN customer_code TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_customer_code ON users (customer_code);

CREATE TABLE IF NOT EXISTS bill_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  header_subtitle TEXT NOT NULL DEFAULT 'FROZEN FOODS & RESTAURANT PACKAGING SOLUTIONS',
  secondary_phone TEXT NOT NULL DEFAULT '9573261696',
  contact_email TEXT NOT NULL DEFAULT 'Rais.frozenfoods@gmail.com',
  website_url TEXT NOT NULL DEFAULT 'https://rais-store.pages.dev',
  gst_number TEXT NOT NULL DEFAULT '',
  upi_id TEXT NOT NULL DEFAULT '9347453135@ybl',
  upi_payee_name TEXT NOT NULL DEFAULT 'RAIS AGENCIES (Rayachoty Depot)',
  default_terms_text TEXT NOT NULL DEFAULT 'Cash on Delivery / Immediate Settlement',
  dispatch_schedule_text TEXT NOT NULL DEFAULT 'Rayachoty Central Cold-Chain Depot • -18°C Deep-Freeze Storage • Daily Dispatch (11 AM & 5 PM)',
  damage_policy_text TEXT NOT NULL DEFAULT 'Report damaged or thawed goods at delivery / within 2 hours.',
  signatory_label TEXT NOT NULL DEFAULT 'For RAIS AGENCIES — Authorised Signatory',
  thank_you_template TEXT NOT NULL DEFAULT 'Thank you, {customer} — We value your business!',
  cross_sell_title TEXT NOT NULL DEFAULT 'Shops like yours also order • మీకు ఉపయోగపడేవి',
  scan_banner_title TEXT NOT NULL DEFAULT 'Scan once: order, rate, follow',
  scan_banner_telugu TEXT NOT NULL DEFAULT 'ఒకే స్కాన్: ఆర్డర్ • రేటింగ్ • ఫాలో • కేటలాగ్',
  scan_target_url TEXT NOT NULL DEFAULT 'https://rais-store.pages.dev',
  whatsapp_number TEXT NOT NULL DEFAULT '919347453135',
  google_review_url TEXT NOT NULL DEFAULT '',
  instagram_url TEXT NOT NULL DEFAULT '',
  youtube_url TEXT NOT NULL DEFAULT '',
  facebook_url TEXT NOT NULL DEFAULT '',
  show_gst_columns INTEGER NOT NULL DEFAULT 0 CHECK (show_gst_columns IN (0, 1)),
  show_cross_sell INTEGER NOT NULL DEFAULT 1 CHECK (show_cross_sell IN (0, 1)),
  show_khata_previous_due INTEGER NOT NULL DEFAULT 1 CHECK (show_khata_previous_due IN (0, 1)),
  show_upi_box INTEGER NOT NULL DEFAULT 1 CHECK (show_upi_box IN (0, 1)),
  show_qr_social_banner INTEGER NOT NULL DEFAULT 1 CHECK (show_qr_social_banner IN (0, 1)),
  show_receiver_signoff INTEGER NOT NULL DEFAULT 1 CHECK (show_receiver_signoff IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT OR IGNORE INTO bill_settings (id) VALUES (1);

CREATE TABLE IF NOT EXISTS customer_ledger_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('OPENING_BALANCE', 'CREDIT_ADJUSTMENT', 'PAYMENT_RECEIVED')),
  amount_paise INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  recorded_by TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_customer_ledger_user ON customer_ledger_entries (user_id, created_at DESC);
