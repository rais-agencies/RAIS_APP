-- Upgrade 9 SKUs (13 new optimized studio WebP packshots + multi-angle PDP galleries)
-- Replaces SVG placeholder on DAIRY-005 (Amul Fresh Cream 1L), blurry 120px SPICE-006 (Oregano),
-- and shared group photos on SAUCE-024 & SAUCE-028, plus clean white-studio primary cuts with
-- existing lifestyle/back photos preserved as secondary PDP gallery slides.

DELETE FROM product_images
WHERE product_id IN (
  'prod-dairy-005',
  'prod-spice-006',
  'prod-spice-003',
  'prod-chicken-002',
  'prod-dairy-006',
  'prod-syrup-003',
  'prod-sauce-028',
  'prod-sauce-024',
  'prod-bakery-004'
);

INSERT INTO product_images (id, product_id, image_url, alt_text, is_primary, is_placeholder, sort_order) VALUES
  -- DAIRY-005: Amul Fresh Cream (1L) — replaces SVG placeholder with 4-angle gallery
  ('img-dairy-005-1', 'prod-dairy-005', '/assets/products/amul_fresh_cream_1l.webp', 'Amul Fresh Cream 1L front packshot', 1, 0, 0),
  ('img-dairy-005-2', 'prod-dairy-005', '/assets/products/amul_fresh_cream_1l_side.webp', 'Amul Fresh Cream 1L side panel', 0, 0, 1),
  ('img-dairy-005-3', 'prod-dairy-005', '/assets/products/amul_fresh_cream_1l_marketer.webp', 'Amul Fresh Cream 1L marketer details', 0, 0, 2),
  ('img-dairy-005-4', 'prod-dairy-005', '/assets/products/amul_fresh_cream_1l_mfr.webp', 'Amul Fresh Cream 1L manufacturing info', 0, 0, 3),

  -- SPICE-006: Chef's Art Oregano Spice Mix & Sprinkler (500g) — replaces blurry 120px thumbnail
  ('img-spice-006-1', 'prod-spice-006', '/assets/products/chefs_art_oregano_sprinkler_500g.webp', 'Chef''s Art Oregano Spice Sprinkler 500g', 1, 0, 0),

  -- SPICE-003: Chef's Art Piri Piri Sprinkler (250g) — clean studio primary + pack secondary
  ('img-spice-003-1', 'prod-spice-003', '/assets/products/chefs_art_piri_piri_sprinkler_250g.webp', 'Chef''s Art Piri Piri Sprinkler 250g studio packshot', 1, 0, 0),
  ('img-spice-003-2', 'prod-spice-003', '/assets/products/vkl_peri_peri_sprinkler_hd.jpg', 'Chef''s Art Piri Piri Sprinkler pouch photo', 0, 0, 1),

  -- CHICKEN-002: ITC Master Chef Crunchy Chicken Nuggets (1 KG) — studio front + back + retail photo
  ('img-chicken-002-1', 'prod-chicken-002', '/assets/products/itc_chicken_nuggets_1kg_front.webp', 'ITC Master Chef Crunchy Chicken Nuggets 1 KG front', 1, 0, 0),
  ('img-chicken-002-2', 'prod-chicken-002', '/assets/products/itc_chicken_nuggets_1kg_back.webp', 'ITC Master Chef Crunchy Chicken Nuggets 1 KG back label', 0, 0, 1),
  ('img-chicken-002-3', 'prod-chicken-002', '/assets/products/itc_crunchy_chicken_nuggets_highres.jpg', 'ITC Master Chef Crunchy Chicken Nuggets freezer pack', 0, 0, 2),

  -- DAIRY-006: Madhusudan Fresh Cream (1L) — pure white studio packshot + kitchen counter lifestyle
  ('img-dairy-006-1', 'prod-dairy-006', '/assets/products/madhusudan_fresh_cream_1l_packshot.webp', 'Madhusudan Fresh Cream 1L Tetra Pak studio packshot', 1, 0, 0),
  ('img-dairy-006-2', 'prod-dairy-006', '/assets/products/madhusudan_fresh_cream_studio.jpg', 'Madhusudan Fresh Cream 1L kitchen serving view', 0, 0, 1),

  -- SYRUP-003: Mrs. Foodrite Chocolate Dressing (1.3 KG) — pure white bottle + kitchen lifestyle
  ('img-syrup-003-1', 'prod-syrup-003', '/assets/products/mrs_foodrite_chocolate_dressing_packshot.webp', 'Mrs. Foodrite Chocolate Dressing 1.3 kg packshot', 1, 0, 0),
  ('img-syrup-003-2', 'prod-syrup-003', '/assets/products/mrs_foodrite_chocolate_dressing_1_3kg.jpg', 'Mrs. Foodrite Chocolate Dressing kitchen display', 0, 0, 1),

  -- SAUCE-028: Tomato Sauce 5kg Commercial Can — crisp white studio packshot (replaces multi-can shelf photo)
  ('img-sauce-028-1', 'prod-sauce-028', '/assets/products/mealtime_tomato_sauce_5kg_studio.webp', 'Tomato Sauce 5 kg commercial can studio packshot', 1, 0, 0),

  -- SAUCE-024: Commercial Synthetic White Vinegar — crisp bottle cutout (replaces multi-can shelf photo)
  ('img-sauce-024-1', 'prod-sauce-024', '/assets/products/synthetic_white_vinegar_studio.webp', 'Commercial Synthetic White Vinegar bottle packshot', 1, 0, 0),

  -- BAKERY-004: Fresh2Go 8.5" Tortilla Wraps — uncropped studio pouch + retail shot
  ('img-bakery-004-1', 'prod-bakery-004', '/assets/products/fresh2go_tortilla_wrap_8_5_studio.webp', 'Fresh2Go 8.5 inch Tortilla Wrap studio packshot', 1, 0, 0),
  ('img-bakery-004-2', 'prod-bakery-004', '/assets/products/fresh2go_tortilla_wrap_8_5.jpg', 'Fresh2Go 8.5 inch Tortilla Wrap close-up', 0, 0, 1);

-- Upgrade category tiles for Chicken & Bakery to match crisp full white-studio framing
UPDATE categories
SET image_url = '/assets/products/itc_chicken_nuggets_1kg_front.webp'
WHERE id = 'cat-chicken-nonveg';

UPDATE categories
SET image_url = '/assets/products/fresh2go_tortilla_wrap_8_5_studio.webp'
WHERE id = 'cat-bakery-buns';
