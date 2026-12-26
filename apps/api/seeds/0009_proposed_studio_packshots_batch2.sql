-- Batch 2 studio packshots from C:\Users\affra\Desktop\Rais_Photo_Staging\02_proposed_studio
-- Replaces external github.io URLs & older dark/blurry photos with crisp self-hosted WebPs on white studio stages.
-- Note: ITC - Chicken Burger Patty (Super), 1.2 Kg.png is intentionally excluded because CHICKEN-004 is Nutrich.

DELETE FROM product_images
WHERE product_id IN (
  'prod-veg-001',
  'prod-syrup-008',
  'prod-sauce-001',
  'prod-chicken-004',
  'prod-veg-011',
  'prod-veg-013'
);

INSERT INTO product_images (id, product_id, image_url, alt_text, is_primary, is_placeholder, sort_order) VALUES
  ('img-veg-001-1', 'prod-veg-001', '/assets/products/amul_french_fries_9mm_studio.webp', 'Amul Happy Treats French Fries 9mm 2.5 kg packshot', 1, 0, 0),
  ('img-syrup-008-1', 'prod-syrup-008', '/assets/products/manama_blue_curacao_studio.webp', 'Manama Blue Curacao Fruit Syrup bottle packshot', 1, 0, 0),
  ('img-sauce-001-1', 'prod-sauce-001', '/assets/products/delmonte_eggless_mayo_1kg_studio.webp', 'Del Monte Eggless Mayonnaise 1 kg pouch packshot', 1, 0, 0),
  ('img-chicken-004-1', 'prod-chicken-004', '/assets/products/nutrich_chicken_burger_patty_1kg_studio.webp', 'Nutrich Chicken Burger Patty 1 kg pouch packshot', 1, 0, 0),
  ('img-veg-011-1', 'prod-veg-011', '/assets/products/itc_veg_burger_patty_studio.webp', 'ITC Master Chef Veg Burger Patty Super packshot', 1, 0, 0),
  ('img-veg-013-1', 'prod-veg-013', '/assets/products/veg_spring_roll_pack_studio.webp', 'Frozen Veg Spring Roll packshot', 1, 0, 0);

-- Upgrade category tiles for French Fries & Frozen Veg to use crisp white-studio WebPs
UPDATE categories
SET image_url = '/assets/products/amul_french_fries_9mm_studio.webp'
WHERE id = 'cat-french-fries';

UPDATE categories
SET image_url = '/assets/products/itc_veg_burger_patty_studio.webp'
WHERE id = 'cat-veg-snacks-fries';

-- Upgrade French Fries 5+ pack editorial promotion image to crisp self-hosted WebP
UPDATE promotions
SET image_url = '/assets/products/amul_french_fries_9mm_studio.webp'
WHERE id = 'promo-fries-5pack';
