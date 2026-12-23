-- RAIS Agencies NEXUS Seed: Variants, HSN/GST metadata, Editorial Promotions, Synonyms & Partner Price Groups

-- 1. Configure GST Rates & HSN Codes accurately (GST-inclusive retail pricing breakdown)
--    18% (1800 bps): Corrugated/plastic packaging, syrups & sauces; 12% (1200 bps): Processed snacks/butter; 5% (500 bps): Spices, frozen veg/paneer/fries
UPDATE products SET hsn_code = '48192020', gst_rate_bps = 1800 WHERE category_id IN ('cat-food-packaging', 'cat-burger-snack-boxes', 'cat-containers-cups');
UPDATE products SET hsn_code = '21039090', gst_rate_bps = 1200 WHERE category_id IN ('cat-sauces-mayo', 'cat-ketchup-sauces');
UPDATE products SET hsn_code = '21069099', gst_rate_bps = 1800 WHERE category_id = 'cat-syrups-crushes';
UPDATE products SET hsn_code = '09109929', gst_rate_bps = 500  WHERE category_id = 'cat-spices-seasonings';
UPDATE products SET hsn_code = '20041000', gst_rate_bps = 500  WHERE category_id IN ('cat-french-fries', 'cat-veg-snacks-fries');
UPDATE products SET hsn_code = '02071400', gst_rate_bps = 500  WHERE category_id IN ('cat-frozen-momos', 'cat-chicken-nonveg', 'cat-frozen-seafood');
UPDATE products SET hsn_code = '04061000', gst_rate_bps = 1200 WHERE category_id IN ('cat-dairy-sweetcorn', 'cat-ice-cream-desserts');
UPDATE products SET hsn_code = '19059090', gst_rate_bps = 500  WHERE category_id = 'cat-bakery-buns';

-- 2. Group real variant families so PDP lets users toggle pack sizes effortlessly
UPDATE products SET variant_group_id = 'grp-mozzarella-diced', variant_label = '1 KG Pouch' WHERE id = 'prod-dairy-001';
UPDATE products SET variant_group_id = 'grp-mozzarella-diced', variant_label = '2 KG Bulk Pouch' WHERE id = 'prod-dairy-002';

UPDATE products SET variant_group_id = 'grp-pizza-box', variant_label = '8x8 Inch Printed (100 Nos)' WHERE id = 'prod-pkg-001';
UPDATE products SET variant_group_id = 'grp-pizza-box', variant_label = '8x8 Inch Colour (100 Nos)' WHERE id = 'prod-pkg-002';
UPDATE products SET variant_group_id = 'grp-pizza-box', variant_label = '9x9 Inch Plain (100 Nos)' WHERE id = 'prod-pkg-003';
UPDATE products SET variant_group_id = 'grp-pizza-box', variant_label = '10x10 Inch Plain (100 Nos)' WHERE id = 'prod-pkg-004';

UPDATE products SET variant_group_id = 'grp-burger-box', variant_label = '4x4 Inch Single (100 Nos)' WHERE id = 'prod-pkg-005';
UPDATE products SET variant_group_id = 'grp-burger-box', variant_label = '5x5 Inch Jumbo (100 Nos)' WHERE id = 'prod-pkg-006';

UPDATE products SET variant_group_id = 'grp-pizza-base', variant_label = '8 Inch Crust (1 Packet)' WHERE id = 'prod-bakery-002';
UPDATE products SET variant_group_id = 'grp-pizza-base', variant_label = '9 Inch Crust (5 Pcs)' WHERE id = 'prod-bakery-003';

UPDATE products SET variant_group_id = 'grp-tortilla-wrap', variant_label = '8.5 Inch (10 Pcs)' WHERE id = 'prod-bakery-004';
UPDATE products SET variant_group_id = 'grp-tortilla-wrap', variant_label = '10 Inch Jumbo' WHERE id = 'prod-bakery-005';

-- 3. Default Customer Price Groups for Admin assignment
INSERT INTO customer_price_groups (id, code, name, description, default_discount_pct, is_active) VALUES
  ('grp_cafe_partner', 'CAFE_PARTNER', 'Cafe & Bakery Partner', 'Curated B2B slab rates for independent coffee shops and bakeries.', 4.0, 1),
  ('grp_qsr_volume', 'QSR_VOLUME', 'QSR & Cloud Kitchen Volume', 'High-throughput pricing tier for burger/pizza chains and daily fryers.', 6.0, 1),
  ('grp_distributor', 'DISTRIBUTOR', 'Regional Sub-Distributor', 'Bulk trade carton pricing for Rayachoty and Annamayya resellers.', 8.0, 1)
ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description, default_discount_pct = excluded.default_discount_pct, is_active = 1;

-- 4. Editorial Promotional Campaigns (clean Apple/Nike editorial cards — never flashy spam banners)
INSERT INTO promotions (id, title, subtitle, badge_text, image_url, target_url, cta_label, terms_text, fulfilment_scope, starts_at, ends_at, sort_order, is_active) VALUES
  ('promo-fries-5pack', 'Stock Up on 5+ French Fries & Snacks', 'Unlock automatic multi-pack slab pricing across Amul 9mm, Hup Hup 6mm shoestring, and McCain fries.', 'BULK SLAB SAVINGS', 'https://rais-agencies-rct.github.io/assets/enhanced_insta_photos/02_Veg_Snacks/amul_french_fries_9mm.jpg', '/categories/french-fries', 'Shop 5+ Pack Deals', 'Valid on select 2.5 KG & 1.5 KG frozen snack packs within 50 km of Rayachoty.', 'LOCAL_FROZEN', '2026-01-01T00:00:00.000Z', '2027-03-31T23:59:59.000Z', 1, 1),
  ('promo-panindia-boxes', 'Custom-Ready Corrugated Pizza & Burger Boxes', 'Crush-resistant 3-ply food cartons bundled in 100-unit trade packs shipped across India.', 'PAN-INDIA COURIER', 'https://rais-agencies-rct.github.io/assets/enhanced_insta_photos/07_Packaging_Disposables/pizza_boxes_8x8_printed_plain_flat.jpg', '/categories/pizza-boxes-liners', 'Explore Packaging', 'Shipping calculated automatically by weight slab & destination Indian PIN code.', 'NATIONAL_PACKAGING', '2026-01-01T00:00:00.000Z', '2027-03-31T23:59:59.000Z', 2, 1),
  ('promo-wholesale-desk', 'Approved Business Accounts Unlock Carton Rates', 'Apply once with restaurant, cafe, or retail credentials for confidential wholesale pricing across RAIS.', 'B2B TRADE ACCESS', '/assets/editorial/hero-editorial.jpg', '/wholesale', 'Apply for Wholesale', 'Approval verified by RAIS Agencies desk in Rayachoty (9347453135).', 'ALL', '2026-01-01T00:00:00.000Z', '2027-12-31T23:59:59.000Z', 3, 1)
ON CONFLICT(id) DO UPDATE SET title = excluded.title, subtitle = excluded.subtitle, badge_text = excluded.badge_text, image_url = excluded.image_url, target_url = excluded.target_url, terms_text = excluded.terms_text, is_active = 1;

-- 5. Search Synonyms (supports customer phrasing + regional food-service terms)
INSERT INTO search_synonyms (id, term, canonical_terms_csv) VALUES
  ('syn-1', 'chips', 'french fries,potato'),
  ('syn-2', 'finger chips', 'french fries,6mm,9mm'),
  ('syn-3', 'dumplings', 'momos,momo'),
  ('syn-4', 'clamshell', 'burger box,4x4,5x5'),
  ('syn-5', 'takeaway box', 'pizza box,burger box,container,bucket'),
  ('syn-6', 'cheese', 'mozzarella,slice,cheesy,paneer'),
  ('syn-7', 'mayo', 'mayonnaise,dip,spread'),
  ('syn-8', 'mocktail', 'mojito,syrup,crush'),
  ('syn-9', 'soft drink syrup', 'manama,mojito,blueberry,blue curacao'),
  ('syn-10', 'wrapping paper', 'butter paper,ogr,tissue'),
  ('syn-11', 'fish', 'seafood,prawns,fish fingers'),
  ('syn-12', 'icecream', 'ice cream,tub,vanilla,chocolate')
ON CONFLICT(id) DO UPDATE SET canonical_terms_csv = excluded.canonical_terms_csv;
