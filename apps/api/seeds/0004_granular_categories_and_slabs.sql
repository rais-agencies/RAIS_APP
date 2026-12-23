-- Granular Nyork-aligned Categories, Starter SKUs, and Bulk Pack Slabs for RAIS Agencies
-- Preserves all 100 official product IDs while upgrading category discoverability and multi-qty pack pricing.

-- 1. Upsert all 15 focused Frozen (LOCAL_FROZEN) & Packaging (NATIONAL_PACKAGING) categories
INSERT INTO categories (id, parent_id, name, slug, fulfilment_type, description, image_url, sort_order, is_active) VALUES
  ('cat-french-fries', NULL, 'French Fries', 'french-fries', 'LOCAL_FROZEN', 'Commercial 6mm shoestring, 9mm classic cut, and masala coated frozen potato fries.', 'https://rais-agencies-rct.github.io/assets/enhanced_insta_photos/02_Veg_Snacks/amul_french_fries_9mm.jpg', 1, 1),
  ('cat-frozen-momos', NULL, 'Frozen Momos', 'frozen-momos', 'LOCAL_FROZEN', 'Steam-ready & fry-ready frozen chicken, veg, and paneer momos stored at -18°C.', 'https://rais-agencies-rct.github.io/assets/products/triken_chicken_momos_pack.jpg', 2, 1),
  ('cat-bakery-buns', NULL, 'Burger Bun & Sandwich Breads', 'burger-bun-sandwich-breads', 'LOCAL_FROZEN', 'Commercial burger buns, par-baked 8" & 9" pizza crusts, and flexible tortilla wraps.', 'https://rais-agencies-rct.github.io/assets/products/fresh2go_tortilla_wrap_8_5.jpg', 3, 1),
  ('cat-dairy-sweetcorn', NULL, 'Cheese & Dairy Products', 'cheese-dairy-products', 'LOCAL_FROZEN', 'IQF diced pizza mozzarella, burger cheese slices, malai paneer, butter, cream & sweet corn.', 'https://rais-agencies-rct.github.io/assets/products/milky_mist_mozzarella_1kg.jpg', 4, 1),
  ('cat-chicken-nonveg', NULL, 'Frozen Chicken Products', 'frozen-chicken-products', 'LOCAL_FROZEN', 'Crisp chicken nuggets, breast strips, burger patties, popcorn chicken & chicken spring rolls.', 'https://rais-agencies-rct.github.io/assets/enhanced_insta_photos/01_Frozen_Chicken/itc_crunchy_chicken_nuggets_highres.jpg', 5, 1),
  ('cat-veg-snacks-fries', NULL, 'Frozen Veg Products', 'frozen-veg-products', 'LOCAL_FROZEN', 'Aloo tikki, paneer pops, cheesy corn triangles, smiles, veg burger patties & spring rolls.', 'https://rais-agencies-rct.github.io/assets/products/itc_crispy_veg_patty.jpg', 6, 1),
  ('cat-ice-cream-desserts', NULL, 'Ice Cream & Frozen Desserts', 'ice-cream-frozen-desserts', 'LOCAL_FROZEN', 'Bulk 4L party tubs, sundae bases & frozen cafe desserts (Starter catalog — edit in Admin).', '/assets/placeholders/frozen-dairy-dessert.svg', 7, 1),
  ('cat-frozen-seafood', NULL, 'Frozen Seafood', 'frozen-seafood', 'LOCAL_FROZEN', 'Breaded fish fingers, IQF prawns & fish burger patties at -18°C (Starter catalog — edit in Admin).', '/assets/placeholders/frozen-seafood.svg', 8, 1),
  ('cat-food-packaging', NULL, 'Pizza Boxes & Liners', 'pizza-boxes-liners', 'NATIONAL_PACKAGING', '3-ply printed & kraft corrugated 8x8, 9x9, 10x10 pizza boxes & 40 GSM greaseproof butter paper.', 'https://rais-agencies-rct.github.io/assets/enhanced_insta_photos/07_Packaging_Disposables/pizza_boxes_8x8_printed_plain_flat.jpg', 9, 1),
  ('cat-burger-snack-boxes', NULL, 'Burger & Snack Boxes', 'burger-snack-boxes', 'NATIONAL_PACKAGING', 'Food-grade 4x4 & 5x5 burger clamshells, fried chicken delivery boxes & party buckets.', 'https://rais-agencies-rct.github.io/assets/enhanced_insta_photos/07_Packaging_Disposables/burger_pastry_boxes_4x4_printed_flat.jpg', 10, 1),
  ('cat-containers-cups', NULL, 'Containers, Cups & Tissues', 'food-containers-cups-tissues', 'NATIONAL_PACKAGING', '35ml mayo portion cups, hinged meal boxes, ripple coffee cups, wooden cutlery & parcel tissues.', '/assets/placeholders/packaging-container.svg', 11, 1),
  ('cat-sauces-mayo', NULL, 'Mayonnaise Dips & Spreads', 'mayonnaise-dips-spreads', 'NATIONAL_PACKAGING', 'Eggless classic veg mayo, smoky tandoori mayo, creamy cheese dip & single-serve sachets.', 'https://rais-agencies-rct.github.io/assets/products/delmonte_eggless_mayo_1kg.jpg', 12, 1),
  ('cat-ketchup-sauces', NULL, 'Tomato Ketchup & Sauces', 'tomato-ketchup-sauces', 'NATIONAL_PACKAGING', 'Ketchup spout pouches & cans, pizza pasta sauce, schezwan, chilli, soya sauce & jalapenos.', 'https://rais-agencies-rct.github.io/assets/products/delmonte_ketchup_1_1kg.jpg', 13, 1),
  ('cat-syrups-crushes', NULL, 'Mojito Syrups & Fruit Crushes', 'mojito-syrups-fruit-crushes', 'NATIONAL_PACKAGING', 'Cafe bar syrups, fruit crushes, chocolate dressing & thick shake bases across India.', 'https://rais-agencies-rct.github.io/assets/products/manama_bar_syrups_shelf.jpg', 14, 1),
  ('cat-spices-seasonings', NULL, 'Spices, Seasonings & Panko', 'spices-seasonings-panko', 'NATIONAL_PACKAGING', 'Crispy Cajun breading, peri-peri sprinklers, panko breadcrumbs, oregano & ground spices.', 'https://rais-agencies-rct.github.io/assets/products/chefs_art_cajun_breading_mix.jpg', 15, 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  slug = excluded.slug,
  fulfilment_type = excluded.fulfilment_type,
  description = excluded.description,
  image_url = excluded.image_url,
  sort_order = excluded.sort_order,
  is_active = 1;

-- 2. Re-assign existing products cleanly into specialized categories (zero broken SKUs or orders)
UPDATE products SET category_id = 'cat-french-fries' WHERE id IN ('prod-veg-001', 'prod-veg-002', 'prod-veg-003');
UPDATE products SET category_id = 'cat-frozen-momos' WHERE id IN ('prod-chicken-001', 'prod-veg-005');
UPDATE products SET category_id = 'cat-veg-snacks-fries' WHERE id = 'prod-dairy-009';
UPDATE products SET category_id = 'cat-burger-snack-boxes' WHERE id IN ('prod-pkg-005', 'prod-pkg-006', 'prod-pkg-007', 'prod-pkg-008', 'prod-pkg-009');
UPDATE products SET category_id = 'cat-containers-cups' WHERE id IN ('prod-pkg-011', 'prod-pkg-012');
UPDATE products SET category_id = 'cat-ketchup-sauces' WHERE id IN (
  'prod-sauce-003', 'prod-sauce-005', 'prod-sauce-006', 'prod-sauce-007', 'prod-sauce-008',
  'prod-sauce-011', 'prod-sauce-012', 'prod-sauce-013', 'prod-sauce-015', 'prod-sauce-018',
  'prod-sauce-019', 'prod-sauce-020', 'prod-sauce-021', 'prod-sauce-022', 'prod-sauce-023',
  'prod-sauce-024', 'prod-sauce-025', 'prod-sauce-026', 'prod-sauce-027', 'prod-sauce-028'
);
UPDATE products SET category_id = 'cat-spices-seasonings' WHERE id IN ('prod-sauce-016', 'prod-sauce-017');

-- 3. Ensure featured imagery fallback on Veg Snacks if primary image is older
UPDATE categories
SET image_url = COALESCE(
  (SELECT pi.image_url FROM products p INNER JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary = 1 WHERE p.category_id = 'cat-veg-snacks-fries' AND p.is_active = 1 LIMIT 1),
  image_url
)
WHERE id = 'cat-veg-snacks-fries';

-- 4. Insert Starter / Dummy Listings for new categories so every category works end-to-end
--    (Admin can replace photos, titles, and rates anytime via /admin/products)
INSERT INTO products (
  id, sku, name, slug, category_id, brand_id, fulfilment_type,
  short_description, description, specifications_json, pack_size, unit, weight_grams, carton_quantity, min_order_qty,
  is_featured, is_best_seller, is_new_arrival, is_temporarily_unavailable, is_active, is_sample_placeholder
) VALUES
  ('prod-frz-fry-starter-1', 'FRIES-STR-01', 'Crisp Coated 9mm Burger Fries (2.5 KG) [Starter]', 'crisp-coated-9mm-burger-fries-2-5-kg-starter', 'cat-french-fries', 'brand-mccain', 'LOCAL_FROZEN',
   'Clear-coated extra crispy 9mm commercial potato fries engineered for delivery heat retention. Starter rate — update photo & rate in Admin.',
   'Starter catalog item in French Fries. Crisp starch-coated 9mm potato fries built for cafes and QSR delivery packaging within 50 km of Rayachoty.',
   '{"Status":"Starter Listing (Editable in Admin)","Cut":"9mm Extra Crispy","Cold Chain":"-18°C Local Rayachoty"}',
   '2.5 KG', 'Bag', 2500, 4, 1, 1, 0, 1, 0, 1, 0),

  ('prod-momo-starter-1', 'MOMO-STR-01', 'Paneer Tikka Frozen Momos (25 Pcs) [Starter]', 'paneer-tikka-frozen-momos-25-pcs-starter', 'cat-frozen-momos', 'brand-triken', 'LOCAL_FROZEN',
   'Spiced cottage cheese momos packed fresh at -18°C for steaming or tandoori grilling. Starter catalog listing — update in Admin.',
   'Starter catalog item in Frozen Momos. Thin momo wrap filled with diced malai paneer and tikka masala seasoning.',
   '{"Status":"Starter Listing (Editable in Admin)","Count":"25 Pieces","Cold Chain":"-18°C Local Rayachoty"}',
   '500g (25 Pieces)', 'Packet', 500, 20, 1, 0, 0, 1, 0, 1, 0),

  ('prod-ice-001', 'ICE-STR-01', 'Commercial Creamy Vanilla Scoop Tub (4 Litre) [Starter]', 'commercial-creamy-vanilla-scoop-tub-4l-starter', 'cat-ice-cream-desserts', 'brand-amul', 'LOCAL_FROZEN',
   'Bulk 4-Litre catering & thick-shake vanilla ice cream tub stored at -18°C. Starter catalog listing — upload photo & final rate in Admin.',
   'Starter listing for Ice Cream & Frozen Desserts category. Ideal base for Oreo shakes, sizzling brownie sundaes, and dessert parlours across Rayachoty.',
   '{"Status":"Starter Listing (Editable in Admin)","Pack":"4 Litre Bulk Tub","Cold Chain":"-18°C Local Rayachoty"}',
   '4 Litre Tub', 'Tub', 2200, 2, 1, 1, 0, 1, 0, 1, 0),

  ('prod-ice-002', 'ICE-STR-02', 'Belgian Chocolate Bulk Ice Cream Tub (4 Litre) [Starter]', 'belgian-chocolate-bulk-ice-cream-tub-4l-starter', 'cat-ice-cream-desserts', 'brand-amul', 'LOCAL_FROZEN',
   'Rich cocoa bulk 4L party tub for cafe scoops, cold coffees & waffle sundaes. Starter catalog listing — edit photo & rate in Admin.',
   'Starter listing for Ice Cream & Frozen Desserts. Smooth rich chocolate scoop tub stored at -18°C in Rayachoty depot.',
   '{"Status":"Starter Listing (Editable in Admin)","Pack":"4 Litre Bulk Tub","Cold Chain":"-18°C Local Rayachoty"}',
   '4 Litre Tub', 'Tub', 2200, 2, 1, 0, 0, 1, 0, 1, 0),

  ('prod-sea-001', 'SEA-STR-01', 'Crispy Breaded Fish Fingers (1 KG) [Starter]', 'crispy-breaded-fish-fingers-1-kg-starter', 'cat-frozen-seafood', 'brand-itc-master-chef', 'LOCAL_FROZEN',
   'Golden crumb-coated tender fish fillet strips ready in 3 minutes. Starter catalog listing — update photo & rate in Admin.',
   'Starter listing for Frozen Seafood category. Individually quick-frozen breaded fish fingers for QSR platters and wraps.',
   '{"Status":"Starter Listing (Editable in Admin)","Prep Time":"3 Min Deep Fry","Cold Chain":"-18°C Local Rayachoty"}',
   '1 KG', 'Pack', 1000, 10, 1, 1, 0, 1, 0, 1, 0),

  ('prod-sea-002', 'SEA-STR-02', 'IQF Deveined Medium Prawns 31/40 (1 KG) [Starter]', 'iqf-deveined-medium-prawns-31-40-1-kg-starter', 'cat-frozen-seafood', 'brand-rais-master', 'LOCAL_FROZEN',
   'Cleaned, tail-off IQF frozen prawns (31/40 count per lb) at -18°C. Starter catalog listing — update photo & rate in Admin.',
   'Starter listing for Frozen Seafood category. Ready-to-cook IQF deveined prawns for restaurant starters, prawn biryani & pasta.',
   '{"Status":"Starter Listing (Editable in Admin)","Grade":"31/40 Peeled & Deveined","Cold Chain":"-18°C Local Rayachoty"}',
   '1 KG', 'Pack', 1000, 10, 1, 0, 0, 1, 0, 1, 0),

  ('prod-pkg-str-01', 'PKG-STR-01', '750ml Black Hinged Biryani & Meal Container (50 Nos) [Starter]', '750ml-black-hinged-meal-container-50-nos-starter', 'cat-containers-cups', 'brand-packaging-solutions', 'NATIONAL_PACKAGING',
   'Microwave-safe leakproof 750ml food-grade container with tight-seal lid (50 Nos). Ships across India — update photo & final rate in Admin.',
   'Starter listing for Containers, Cups & Tissues. Heavy-duty takeaway food box suitable for noodles, fried rice, pasta & curries.',
   '{"Status":"Starter Listing (Editable in Admin)","Capacity":"750ml","Dispatch Zone":"Pan-India Courier Dispatch"}',
   '50 Nos', 'Pack', 1150, 200, 1, 1, 0, 1, 0, 1, 0),

  ('prod-pkg-str-02', 'PKG-STR-02', 'Ripple Wall Hot Paper Coffee Cups 150ml (100 Nos) [Starter]', 'ripple-wall-hot-paper-cups-150ml-100-nos-starter', 'cat-containers-cups', 'brand-packaging-solutions', 'NATIONAL_PACKAGING',
   'Insulated triple-layer ripple craft paper tea & coffee cups (150ml, 100 Nos pack). Pan-India dispatch — edit photo & rate in Admin.',
   'Starter listing for Containers, Cups & Tissues. Heat-safe textured grip paper cups ideal for cafes and takeaway beverage kiosks.',
   '{"Status":"Starter Listing (Editable in Admin)","Capacity":"150ml","Dispatch Zone":"Pan-India Courier Dispatch"}',
   '100 Nos', 'Pack', 850, 1000, 1, 0, 0, 1, 0, 1, 0)
ON CONFLICT(id) DO UPDATE SET
  category_id = excluded.category_id,
  name = excluded.name,
  slug = excluded.slug,
  short_description = excluded.short_description,
  specifications_json = excluded.specifications_json,
  is_active = 1,
  is_sample_placeholder = 0;

INSERT INTO product_images (id, product_id, image_url, alt_text, is_primary, is_placeholder, sort_order) VALUES
  ('img-frz-fry-str-1', 'prod-frz-fry-starter-1', '/assets/placeholders/frozen-fries.svg', 'Crisp Coated 9mm Burger Fries Starter', 1, 1, 0),
  ('img-momo-str-1', 'prod-momo-starter-1', '/assets/placeholders/frozen-momos.svg', 'Paneer Tikka Frozen Momos Starter', 1, 1, 0),
  ('img-ice-001-1', 'prod-ice-001', '/assets/placeholders/frozen-dairy-dessert.svg', 'Commercial Vanilla Scoop Tub Starter', 1, 1, 0),
  ('img-ice-002-1', 'prod-ice-002', '/assets/placeholders/frozen-dairy-dessert.svg', 'Belgian Chocolate Ice Cream Tub Starter', 1, 1, 0),
  ('img-sea-001-1', 'prod-sea-001', '/assets/placeholders/frozen-seafood.svg', 'Crispy Breaded Fish Fingers Starter', 1, 1, 0),
  ('img-sea-002-1', 'prod-sea-002', '/assets/placeholders/frozen-seafood.svg', 'IQF Deveined Medium Prawns Starter', 1, 1, 0),
  ('img-pkg-str-01-1', 'prod-pkg-str-01', '/assets/placeholders/packaging-container.svg', '750ml Hinged Meal Container Starter', 1, 1, 0),
  ('img-pkg-str-02-1', 'prod-pkg-str-02', '/assets/placeholders/packaging-cups.svg', 'Ripple Wall Hot Paper Cups Starter', 1, 1, 0)
ON CONFLICT(id) DO UPDATE SET image_url = excluded.image_url, alt_text = excluded.alt_text, is_primary = 1, is_placeholder = 1;

INSERT INTO inventory (product_id, stock_qty, reserved_qty, low_stock_threshold) VALUES
  ('prod-frz-fry-starter-1', 20, 0, 5),
  ('prod-momo-starter-1', 20, 0, 5),
  ('prod-ice-001', 12, 0, 3),
  ('prod-ice-002', 12, 0, 3),
  ('prod-sea-001', 15, 0, 4),
  ('prod-sea-002', 15, 0, 4),
  ('prod-pkg-str-01', 30, 0, 5),
  ('prod-pkg-str-02', 30, 0, 5)
ON CONFLICT(product_id) DO NOTHING;

-- Starter 1+ unit pricing for new categories + promo offer badges so DEALS tab shines
INSERT INTO product_prices (id, product_id, customer_tier, customer_user_id, min_qty, unit_price_paise, promo_price_paise, is_active) VALUES
  ('prc-frz-fry-str-1-ret', 'prod-frz-fry-starter-1', 'RETAIL', NULL, 1, 29500, 27900, 1),
  ('prc-momo-str-1-ret', 'prod-momo-starter-1', 'RETAIL', NULL, 1, 18500, 17500, 1),
  ('prc-ice-001-ret', 'prod-ice-001', 'RETAIL', NULL, 1, 62000, 58500, 1),
  ('prc-ice-002-ret', 'prod-ice-002', 'RETAIL', NULL, 1, 68000, NULL, 1),
  ('prc-sea-001-ret', 'prod-sea-001', 'RETAIL', NULL, 1, 39000, 36900, 1),
  ('prc-sea-002-ret', 'prod-sea-002', 'RETAIL', NULL, 1, 56000, NULL, 1),
  ('prc-pkg-str-01-ret', 'prod-pkg-str-01', 'RETAIL', NULL, 1, 24000, 22500, 1),
  ('prc-pkg-str-02-ret', 'prod-pkg-str-02', 'RETAIL', NULL, 1, 18000, NULL, 1)
ON CONFLICT(id) DO UPDATE SET unit_price_paise = excluded.unit_price_paise, promo_price_paise = excluded.promo_price_paise, is_active = 1;

-- 5. Add Nyork-style multi-tier RETAIL pack slabs (5+ packs savings) across top movers
--    Server cart resolution (resolveUnitPriceForViewer) automatically enforces min_qty <= quantity!
INSERT INTO product_prices (id, product_id, customer_tier, customer_user_id, min_qty, unit_price_paise, promo_price_paise, is_active) VALUES
  ('prc-prod-veg-001-ret-5', 'prod-veg-001', 'RETAIL', NULL, 5, 27500, NULL, 1),
  ('prc-prod-veg-002-ret-5', 'prod-veg-002', 'RETAIL', NULL, 5, 26900, NULL, 1),
  ('prc-prod-veg-003-ret-5', 'prod-veg-003', 'RETAIL', NULL, 5, 32500, NULL, 1),
  ('prc-frz-fry-str-1-ret-5', 'prod-frz-fry-starter-1', 'RETAIL', NULL, 5, 26900, NULL, 1),
  ('prc-prod-chicken-001-ret-5', 'prod-chicken-001', 'RETAIL', NULL, 5, 17200, NULL, 1),
  ('prc-prod-veg-005-ret-5', 'prod-veg-005', 'RETAIL', NULL, 5, 15800, NULL, 1),
  ('prc-momo-str-1-ret-5', 'prod-momo-starter-1', 'RETAIL', NULL, 5, 16800, NULL, 1),
  ('prc-prod-chicken-002-ret-5', 'prod-chicken-002', 'RETAIL', NULL, 5, 32500, NULL, 1),
  ('prc-prod-chicken-003-ret-5', 'prod-chicken-003', 'RETAIL', NULL, 5, 41200, NULL, 1),
  ('prc-prod-veg-004-ret-5', 'prod-veg-004', 'RETAIL', NULL, 5, 35500, NULL, 1),
  ('prc-prod-dairy-001-ret-5', 'prod-dairy-001', 'RETAIL', NULL, 5, 44200, NULL, 1),
  ('prc-prod-dairy-003-ret-5', 'prod-dairy-003', 'RETAIL', NULL, 5, 43200, NULL, 1),
  ('prc-prod-pkg-001-ret-5', 'prod-pkg-001', 'RETAIL', NULL, 5, 59500, NULL, 1),
  ('prc-prod-pkg-003-ret-5', 'prod-pkg-003', 'RETAIL', NULL, 5, 57500, NULL, 1),
  ('prc-prod-pkg-004-ret-5', 'prod-pkg-004', 'RETAIL', NULL, 5, 76800, NULL, 1),
  ('prc-prod-pkg-005-ret-5', 'prod-pkg-005', 'RETAIL', NULL, 5, 33500, NULL, 1),
  ('prc-prod-pkg-008-ret-5', 'prod-pkg-008', 'RETAIL', NULL, 5, 52000, NULL, 1),
  ('prc-prod-sauce-001-ret-5', 'prod-sauce-001', 'RETAIL', NULL, 5, 18700, NULL, 1),
  ('prc-prod-sauce-002-ret-5', 'prod-sauce-002', 'RETAIL', NULL, 5, 30200, NULL, 1),
  ('prc-prod-sauce-003-ret-5', 'prod-sauce-003', 'RETAIL', NULL, 5, 16300, NULL, 1),
  ('prc-prod-syrup-009-ret-5', 'prod-syrup-009', 'RETAIL', NULL, 5, 27800, NULL, 1),
  ('prc-prod-spice-001-ret-5', 'prod-spice-001', 'RETAIL', NULL, 5, 30200, NULL, 1),
  ('prc-pkg-str-01-ret-5', 'prod-pkg-str-01', 'RETAIL', NULL, 5, 21500, NULL, 1),
  ('prc-sea-001-ret-5', 'prod-sea-001', 'RETAIL', NULL, 5, 35500, NULL, 1)
ON CONFLICT(id) DO UPDATE SET unit_price_paise = excluded.unit_price_paise, is_active = 1;
