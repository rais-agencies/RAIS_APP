-- RAIS Agencies Development Seed (Stage 1 & Stage 2)
-- Uses idempotent ON CONFLICT DO UPDATE upserts so foreign keys with ON DELETE RESTRICT
-- are never violated when re-seeding an existing local database.

INSERT INTO delivery_settings (
  id,
  origin_name,
  origin_address,
  origin_pincode,
  origin_lat,
  origin_lng,
  frozen_radius_km,
  frozen_base_charge_paise,
  frozen_free_above_paise,
  frozen_eta_text,
  frozen_temporarily_paused
) VALUES (
  1,
  'RAIS Agencies, Rayachoty',
  'Beside Indel Money Bank, Sundupalli Road, Near Reddies Colony, Rayachoty – 516269',
  '516269',
  14.0583,
  78.7517,
  50.0,
  4000,
  150000,
  'Same-day or next-slot chilled local dispatch (configure slots in Admin)',
  0
) ON CONFLICT(id) DO UPDATE SET
  origin_name = excluded.origin_name,
  origin_address = excluded.origin_address,
  origin_pincode = excluded.origin_pincode,
  origin_lat = excluded.origin_lat,
  origin_lng = excluded.origin_lng,
  frozen_radius_km = excluded.frozen_radius_km,
  frozen_base_charge_paise = excluded.frozen_base_charge_paise,
  frozen_free_above_paise = excluded.frozen_free_above_paise,
  frozen_eta_text = excluded.frozen_eta_text,
  frozen_temporarily_paused = excluded.frozen_temporarily_paused;

INSERT INTO shipping_rules (
  id, name, zone_code, min_weight_grams, max_weight_grams,
  base_charge_paise, per_extra_500g_paise, free_above_paise,
  estimated_days_min, estimated_days_max, is_active
) VALUES
  ('sr-ap-tg', 'AP & Telangana Surface Packaging', 'LOCAL_AP_TG', 0, 500000, 6000, 1800, 250000, 1, 3, 1),
  ('sr-south', 'South India Standard Packaging', 'SOUTH_INDIA', 0, 500000, 8500, 2500, 350000, 2, 4, 1),
  ('sr-roi', 'Pan-India Courier Packaging', 'REST_OF_INDIA', 0, 500000, 11000, 3500, 500000, 4, 7, 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  zone_code = excluded.zone_code,
  base_charge_paise = excluded.base_charge_paise,
  per_extra_500g_paise = excluded.per_extra_500g_paise,
  free_above_paise = excluded.free_above_paise,
  estimated_days_min = excluded.estimated_days_min,
  estimated_days_max = excluded.estimated_days_max,
  is_active = excluded.is_active;

INSERT INTO pincode_directory (
  pincode, city, district, state, zone_code, latitude, longitude, packaging_serviceable, cod_available
) VALUES
  -- Within 50 km of Rayachoty (14.0583, 78.7517)
  ('516269', 'Rayachoty', 'Annamayya', 'Andhra Pradesh', 'LOCAL_AP_TG', 14.0583, 78.7517, 1, 1),
  ('516130', 'T. Sundupalli', 'Annamayya', 'Andhra Pradesh', 'LOCAL_AP_TG', 14.0412, 78.9024, 1, 1),
  ('516257', 'Lakkireddipalli', 'Annamayya', 'Andhra Pradesh', 'LOCAL_AP_TG', 14.1725, 78.6981, 1, 1),
  ('516267', 'Galiveedu', 'Annamayya', 'Andhra Pradesh', 'LOCAL_AP_TG', 14.0333, 78.5000, 1, 1),
  ('516001', 'Kadapa', 'YSR Kadapa', 'Andhra Pradesh', 'LOCAL_AP_TG', 14.4698, 78.8240, 1, 1),
  ('516115', 'Rajampet', 'Annamayya', 'Andhra Pradesh', 'LOCAL_AP_TG', 14.1951, 79.1591, 1, 1),
  ('517214', 'Pileru', 'Annamayya', 'Andhra Pradesh', 'LOCAL_AP_TG', 13.6549, 78.9471, 1, 1),

  -- Outside 50 km in AP / Telangana / South India / Rest of India (Packaging only)
  ('517325', 'Madanapalle', 'Annamayya', 'Andhra Pradesh', 'LOCAL_AP_TG', 13.5503, 78.5029, 1, 1),
  ('517501', 'Tirupati', 'Tirupati', 'Andhra Pradesh', 'LOCAL_AP_TG', 13.6355, 79.4199, 1, 1),
  ('517001', 'Chittoor', 'Chittoor', 'Andhra Pradesh', 'LOCAL_AP_TG', 13.2172, 79.1003, 1, 1),
  ('515001', 'Anantapur', 'Anantapur', 'Andhra Pradesh', 'LOCAL_AP_TG', 14.6819, 77.6006, 1, 1),
  ('518001', 'Kurnool', 'Kurnool', 'Andhra Pradesh', 'LOCAL_AP_TG', 15.8281, 78.0373, 1, 1),
  ('524001', 'Nellore', 'SPSR Nellore', 'Andhra Pradesh', 'LOCAL_AP_TG', 14.4426, 79.9865, 1, 1),
  ('520001', 'Vijayawada', 'NTR', 'Andhra Pradesh', 'LOCAL_AP_TG', 16.5062, 80.6480, 1, 1),
  ('530001', 'Visakhapatnam', 'Visakhapatnam', 'Andhra Pradesh', 'LOCAL_AP_TG', 17.6868, 83.2185, 1, 1),
  ('500001', 'Hyderabad', 'Hyderabad', 'Telangana', 'LOCAL_AP_TG', 17.3850, 78.4867, 1, 1),
  ('560001', 'Bengaluru', 'Bengaluru Urban', 'Karnataka', 'SOUTH_INDIA', 12.9716, 77.5946, 1, 1),
  ('600001', 'Chennai', 'Chennai', 'Tamil Nadu', 'SOUTH_INDIA', 13.0827, 80.2707, 1, 1),
  ('682001', 'Kochi', 'Ernakulam', 'Kerala', 'SOUTH_INDIA', 9.9312, 76.2673, 1, 1),
  ('400001', 'Mumbai', 'Mumbai', 'Maharashtra', 'REST_OF_INDIA', 18.9388, 72.8354, 1, 1),
  ('411001', 'Pune', 'Pune', 'Maharashtra', 'REST_OF_INDIA', 18.5204, 73.8567, 1, 1),
  ('110001', 'New Delhi', 'New Delhi', 'Delhi', 'REST_OF_INDIA', 28.6139, 77.2090, 1, 1),
  ('700001', 'Kolkata', 'Kolkata', 'West Bengal', 'REST_OF_INDIA', 22.5726, 88.3639, 1, 0)
ON CONFLICT(pincode) DO UPDATE SET
  city = excluded.city,
  district = excluded.district,
  state = excluded.state,
  zone_code = excluded.zone_code,
  latitude = excluded.latitude,
  longitude = excluded.longitude,
  packaging_serviceable = excluded.packaging_serviceable,
  cod_available = excluded.cod_available;

-- Sample Configurable Brand Slots (replaced with genuine partner brands in Admin)
INSERT INTO brands (
  id, name, slug, logo_url, description, is_featured, is_active
) VALUES
  (
    'brand-sample-pkg',
    'RAIS Packaging Line (Sample Slot)',
    'rais-packaging-sample',
    NULL,
    'Temporary brand filter slot for food-service packaging lines; replace with verified brand names in Stage 5 Admin.',
    1,
    1
  ),
  (
    'brand-sample-frz',
    'Cold-Chain Selection (Sample Slot)',
    'cold-chain-sample',
    NULL,
    'Temporary brand filter slot for frozen food partners; replace with verified brand names in Stage 5 Admin.',
    1,
    1
  )
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  slug = excluded.slug,
  description = excluded.description,
  is_featured = excluded.is_featured,
  is_active = excluded.is_active;

-- Core Product Categories (from RAIS PRD & Master Build Prompt)
INSERT INTO categories (
  id, parent_id, name, slug, fulfilment_type, description, image_url, sort_order, is_active
) VALUES
  ('cat-pizza-boxes', NULL, 'Pizza Boxes', 'pizza-boxes', 'NATIONAL_PACKAGING', 'Corrugated takeaway and delivery pizza cartons in standard QSR sizes.', '/assets/placeholders/packaging-pizza.svg', 1, 1),
  ('cat-burger-boxes', NULL, 'Burger & Snack Boxes', 'burger-boxes', 'NATIONAL_PACKAGING', 'Ventilated Kraft and food-grade paperboard burger, fries, and wrap boxes.', '/assets/placeholders/packaging-burger.svg', 2, 1),
  ('cat-food-containers', NULL, 'Food Containers', 'food-containers', 'NATIONAL_PACKAGING', 'Leak-resistant meal bowls, hinged containers, and curry tubs for delivery.', '/assets/placeholders/packaging-container.svg', 3, 1),
  ('cat-paper-cups', NULL, 'Paper Cups & Lids', 'paper-cups', 'NATIONAL_PACKAGING', 'Hot and cold beverage cups, ripple sleeves, and sip-through lids.', '/assets/placeholders/packaging-cups.svg', 4, 1),
  ('cat-food-wrapping', NULL, 'Food Wrapping Materials', 'food-wrapping', 'NATIONAL_PACKAGING', 'Butter paper sheets, aluminium foils, cling film, and custom food wraps.', '/assets/placeholders/packaging-wrap.svg', 5, 1),

  ('cat-french-fries', NULL, 'French Fries & Potato', 'french-fries', 'LOCAL_FROZEN', 'Frozen straight-cut, crinkle, and coated fries stored under -18C cold chain.', '/assets/placeholders/frozen-fries.svg', 6, 1),
  ('cat-chicken-nuggets', NULL, 'Chicken Nuggets & Snacks', 'chicken-nuggets', 'LOCAL_FROZEN', 'Crispy frozen chicken nuggets, strips, patties, and QSR appetizers.', '/assets/placeholders/frozen-nuggets.svg', 7, 1),
  ('cat-momos', NULL, 'Momos & Dumplings', 'momos', 'LOCAL_FROZEN', 'Veg, paneer, and chicken frozen momos ready for steam or pan-fry.', '/assets/placeholders/frozen-momos.svg', 8, 1),
  ('cat-frozen-veg', NULL, 'Frozen Vegetables', 'frozen-vegetables', 'LOCAL_FROZEN', 'IQF green peas, sweet corn kernels, and mixed kitchen vegetables.', '/assets/placeholders/frozen-veg.svg', 9, 1),
  ('cat-cheese-dairy', NULL, 'Cheese & Dairy', 'cheese-dairy', 'LOCAL_FROZEN', 'Mozzarella dice, cheddar slices, and commercial foodservice dairy packs.', '/assets/placeholders/frozen-cheese.svg', 10, 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  slug = excluded.slug,
  fulfilment_type = excluded.fulfilment_type,
  description = excluded.description,
  image_url = excluded.image_url,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- Clearly labeled sample placeholder products (ZERO fabricated prices or stock)
INSERT INTO products (
  id, sku, name, slug, category_id, brand_id, fulfilment_type,
  short_description, description, specifications_json,
  pack_size, unit, weight_grams, carton_quantity, min_order_qty,
  is_featured, is_best_seller, is_new_arrival, is_temporarily_unavailable, is_active, is_sample_placeholder
) VALUES
  (
    'prod-sample-pkg-1',
    'SAMPLE-PKG-PIZZA-10',
    'Sample Preview: 10-Inch Corrugated Pizza Box',
    'sample-10-inch-corrugated-pizza-box',
    'cat-pizza-boxes',
    'brand-sample-pkg',
    'NATIONAL_PACKAGING',
    'Temporary sample listing — awaiting genuine RAIS product photo, pricing, and stock.',
    'Representative packaging specification slot for 3-ply food-grade corrugated pizza cartons shipped across India via standard courier slabs.',
    '{"Listing Status":"Temporary Sample Placeholder","Material":"3-Ply Virgin Kraft","Dimensions":"10 x 10 x 1.75 in","Fulfilment":"Pan-India Courier"}',
    '50 Boxes',
    'Pack',
    2400,
    200,
    1,
    1, 1, 0, 0, 1, 1
  ),
  (
    'prod-sample-pkg-2',
    'SAMPLE-PKG-BURGER-STD',
    'Sample Preview: Kraft Clamshell Burger Box',
    'sample-kraft-clamshell-burger-box',
    'cat-burger-boxes',
    'brand-sample-pkg',
    'NATIONAL_PACKAGING',
    'Temporary sample listing — awaiting genuine RAIS product photo, pricing, and stock.',
    'Representative food-service burger box slot designed for QSR and cafe takeaway across India.',
    '{"Listing Status":"Temporary Sample Placeholder","Material":"Food-grade Paperboard","Ventilation":"Side steam vents","Fulfilment":"Pan-India Courier"}',
    '100 Boxes',
    'Pack',
    1800,
    500,
    1,
    1, 0, 1, 0, 1, 1
  ),
  (
    'prod-sample-pkg-3',
    'SAMPLE-PKG-CONT-750',
    'Sample Preview: 750ml Meal Container with Lid',
    'sample-750ml-meal-container',
    'cat-food-containers',
    'brand-sample-pkg',
    'NATIONAL_PACKAGING',
    'Temporary sample listing — awaiting genuine RAIS product photo, pricing, and stock.',
    'Representative food-delivery container slot suitable for curries, rice bowls, and hot parcels.',
    '{"Listing Status":"Temporary Sample Placeholder","Capacity":"750 ml","Leak Resistance":"Snap-fit lid","Fulfilment":"Pan-India Courier"}',
    '50 Sets',
    'Pack',
    1500,
    300,
    1,
    0, 1, 0, 0, 1, 1
  ),
  (
    'prod-sample-pkg-4',
    'SAMPLE-PKG-CUP-250',
    'Sample Preview: 250ml Double-Wall Paper Cup',
    'sample-250ml-paper-cup',
    'cat-paper-cups',
    'brand-sample-pkg',
    'NATIONAL_PACKAGING',
    'Temporary sample listing — awaiting genuine RAIS product photo, pricing, and stock.',
    'Representative beverage packaging slot for tea, coffee, and cold drinks.',
    '{"Listing Status":"Temporary Sample Placeholder","Capacity":"250 ml","Lining":"Food-grade PE","Fulfilment":"Pan-India Courier"}',
    '100 Cups',
    'Sleeve',
    950,
    1000,
    1,
    1, 0, 1, 0, 1, 1
  ),
  (
    'prod-sample-pkg-5',
    'SAMPLE-PKG-WRAP-FOIL',
    'Sample Preview: Commercial Greaseproof Food Wrap',
    'sample-greaseproof-food-wrap',
    'cat-food-wrapping',
    'brand-sample-pkg',
    'NATIONAL_PACKAGING',
    'Temporary sample listing — awaiting genuine RAIS product photo, pricing, and stock.',
    'Representative wrapping sheet slot for rolls, sandwiches, burgers, and bakery parcels.',
    '{"Listing Status":"Temporary Sample Placeholder","Grade":"Food-safe greaseproof","Fulfilment":"Pan-India Courier"}',
    '100 Sheets',
    'Pack',
    700,
    20,
    1,
    0, 0, 1, 0, 1, 1
  ),
  (
    'prod-sample-frz-1',
    'SAMPLE-FRZ-FRIES-9MM',
    'Sample Preview: Straight-Cut Frozen French Fries',
    'sample-straight-cut-frozen-french-fries',
    'cat-french-fries',
    'brand-sample-frz',
    'LOCAL_FROZEN',
    'Temporary sample listing — 50 km Rayachoty local cold-chain delivery only.',
    'Representative frozen fries slot. Actual brand, pack weight, price, and stock are configured in Admin.',
    '{"Listing Status":"Temporary Sample Placeholder","Storage Temp":"-18 C","Delivery Zone":"50 km around Rayachoty","Courier Allowed":"No"}',
    '2.5 kg',
    'Bag',
    2500,
    4,
    1,
    1, 1, 0, 0, 1, 1
  ),
  (
    'prod-sample-frz-2',
    'SAMPLE-FRZ-NUGGET-1KG',
    'Sample Preview: Crispy Frozen Chicken Nuggets',
    'sample-crispy-frozen-chicken-nuggets',
    'cat-chicken-nuggets',
    'brand-sample-frz',
    'LOCAL_FROZEN',
    'Temporary sample listing — 50 km Rayachoty local cold-chain delivery only.',
    'Representative frozen snack slot. Genuine RAIS inventory, brand photo, and pricing will replace this sample.',
    '{"Listing Status":"Temporary Sample Placeholder","Storage Temp":"-18 C","Delivery Zone":"50 km around Rayachoty","Courier Allowed":"No"}',
    '1 kg',
    'Pack',
    1000,
    10,
    1,
    1, 1, 0, 0, 1, 1
  ),
  (
    'prod-sample-frz-3',
    'SAMPLE-FRZ-MOMOS-VEG',
    'Sample Preview: Classic Veg Frozen Momos',
    'sample-classic-veg-frozen-momos',
    'cat-momos',
    'brand-sample-frz',
    'LOCAL_FROZEN',
    'Temporary sample listing — 50 km Rayachoty local cold-chain delivery only.',
    'Representative frozen momos slot for QSR cafes and home freezers within 50 km of Rayachoty.',
    '{"Listing Status":"Temporary Sample Placeholder","Storage Temp":"-18 C","Delivery Zone":"50 km around Rayachoty","Courier Allowed":"No"}',
    '25 Pieces',
    'Pack',
    625,
    12,
    1,
    1, 0, 1, 0, 1, 1
  ),
  (
    'prod-sample-frz-4',
    'SAMPLE-FRZ-PEAS-1KG',
    'Sample Preview: IQF Frozen Green Peas',
    'sample-iqf-frozen-green-peas',
    'cat-frozen-veg',
    'brand-sample-frz',
    'LOCAL_FROZEN',
    'Temporary sample listing — 50 km Rayachoty local cold-chain delivery only.',
    'Representative frozen vegetables slot. Delivered exclusively within 50 km of RAIS Agencies.',
    '{"Listing Status":"Temporary Sample Placeholder","Storage Temp":"-18 C","Delivery Zone":"50 km around Rayachoty","Courier Allowed":"No"}',
    '1 kg',
    'Pack',
    1000,
    10,
    1,
    0, 1, 0, 0, 1, 1
  ),
  (
    'prod-sample-frz-5',
    'SAMPLE-FRZ-MOZZ-2KG',
    'Sample Preview: Diced Mozzarella Pizza Cheese',
    'sample-diced-mozzarella-pizza-cheese',
    'cat-cheese-dairy',
    'brand-sample-frz',
    'LOCAL_FROZEN',
    'Temporary sample listing — 50 km Rayachoty local cold-chain delivery only.',
    'Representative frozen cheese & dairy slot for pizzerias, cafes, and kitchens around Rayachoty.',
    '{"Listing Status":"Temporary Sample Placeholder","Storage Temp":"Chilled / Frozen","Delivery Zone":"50 km around Rayachoty","Courier Allowed":"No"}',
    '2 kg',
    'Pack',
    2000,
    5,
    1,
    1, 0, 1, 0, 1, 1
  )
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  slug = excluded.slug,
  category_id = excluded.category_id,
  brand_id = excluded.brand_id,
  fulfilment_type = excluded.fulfilment_type,
  short_description = excluded.short_description,
  description = excluded.description,
  specifications_json = excluded.specifications_json,
  pack_size = excluded.pack_size,
  unit = excluded.unit,
  weight_grams = excluded.weight_grams,
  carton_quantity = excluded.carton_quantity,
  min_order_qty = excluded.min_order_qty,
  is_featured = excluded.is_featured,
  is_best_seller = excluded.is_best_seller,
  is_new_arrival = excluded.is_new_arrival,
  is_active = excluded.is_active,
  is_sample_placeholder = excluded.is_sample_placeholder;

-- Primary + Secondary gallery images per product
INSERT INTO product_images (id, product_id, image_url, alt_text, is_primary, is_placeholder, sort_order) VALUES
  ('img-pkg-1', 'prod-sample-pkg-1', '/assets/placeholders/packaging-pizza.svg', 'Sample placeholder for pizza box packaging', 1, 1, 0),
  ('img-pkg-1b', 'prod-sample-pkg-1', '/assets/placeholders/packaging-spec-view.svg', 'Sample courier packaging specification placeholder', 0, 1, 1),
  ('img-pkg-2', 'prod-sample-pkg-2', '/assets/placeholders/packaging-burger.svg', 'Sample placeholder for burger box packaging', 1, 1, 0),
  ('img-pkg-2b', 'prod-sample-pkg-2', '/assets/placeholders/packaging-spec-view.svg', 'Sample courier packaging specification placeholder', 0, 1, 1),
  ('img-pkg-3', 'prod-sample-pkg-3', '/assets/placeholders/packaging-container.svg', 'Sample placeholder for food container packaging', 1, 1, 0),
  ('img-pkg-3b', 'prod-sample-pkg-3', '/assets/placeholders/packaging-spec-view.svg', 'Sample courier packaging specification placeholder', 0, 1, 1),
  ('img-pkg-4', 'prod-sample-pkg-4', '/assets/placeholders/packaging-cups.svg', 'Sample placeholder for paper cup packaging', 1, 1, 0),
  ('img-pkg-4b', 'prod-sample-pkg-4', '/assets/placeholders/packaging-spec-view.svg', 'Sample courier packaging specification placeholder', 0, 1, 1),
  ('img-pkg-5', 'prod-sample-pkg-5', '/assets/placeholders/packaging-wrap.svg', 'Sample placeholder for food wrapping packaging', 1, 1, 0),
  ('img-pkg-5b', 'prod-sample-pkg-5', '/assets/placeholders/packaging-spec-view.svg', 'Sample courier packaging specification placeholder', 0, 1, 1),
  ('img-frz-1', 'prod-sample-frz-1', '/assets/placeholders/frozen-fries.svg', 'Sample placeholder for frozen french fries', 1, 1, 0),
  ('img-frz-1b', 'prod-sample-frz-1', '/assets/placeholders/frozen-coldchain-view.svg', 'Sample cold-chain dispatch specification placeholder', 0, 1, 1),
  ('img-frz-2', 'prod-sample-frz-2', '/assets/placeholders/frozen-nuggets.svg', 'Sample placeholder for frozen chicken nuggets', 1, 1, 0),
  ('img-frz-2b', 'prod-sample-frz-2', '/assets/placeholders/frozen-coldchain-view.svg', 'Sample cold-chain dispatch specification placeholder', 0, 1, 1),
  ('img-frz-3', 'prod-sample-frz-3', '/assets/placeholders/frozen-momos.svg', 'Sample placeholder for frozen momos', 1, 1, 0),
  ('img-frz-3b', 'prod-sample-frz-3', '/assets/placeholders/frozen-coldchain-view.svg', 'Sample cold-chain dispatch specification placeholder', 0, 1, 1),
  ('img-frz-4', 'prod-sample-frz-4', '/assets/placeholders/frozen-veg.svg', 'Sample placeholder for frozen vegetables', 1, 1, 0),
  ('img-frz-4b', 'prod-sample-frz-4', '/assets/placeholders/frozen-coldchain-view.svg', 'Sample cold-chain dispatch specification placeholder', 0, 1, 1),
  ('img-frz-5', 'prod-sample-frz-5', '/assets/placeholders/frozen-cheese.svg', 'Sample placeholder for frozen cheese and dairy', 1, 1, 0),
  ('img-frz-5b', 'prod-sample-frz-5', '/assets/placeholders/frozen-coldchain-view.svg', 'Sample cold-chain dispatch specification placeholder', 0, 1, 1)
ON CONFLICT(id) DO UPDATE SET
  image_url = excluded.image_url,
  alt_text = excluded.alt_text,
  is_primary = excluded.is_primary,
  is_placeholder = excluded.is_placeholder,
  sort_order = excluded.sort_order;
