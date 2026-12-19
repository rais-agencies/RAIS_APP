-- Stage 4 QA Checkout Fixtures (Strictly Separated from Genuine 100 RAIS SKUs)
-- Purpose: Enables full end-to-end cart, coupon, mixed-fulfilment, 50km restriction,
-- reorder, and price/payment tamper verification without fabricating prices on real RAIS SKUs.
-- Admin can deactivate or delete these TEST-* fixtures in Stage 5 once real prices are entered.

INSERT INTO products (
  id, sku, name, slug, category_id, brand_id, fulfilment_type,
  short_description, description, specifications_json,
  pack_size, unit, weight_grams, carton_quantity, min_order_qty,
  is_featured, is_best_seller, is_new_arrival, is_temporarily_unavailable, is_active, is_sample_placeholder
) VALUES
  (
    'prod-qa-pkg-fixture',
    'TEST-PKG-001',
    '[QA Test Fixture] Pan-India Packaging Test Carton',
    'qa-test-packaging-carton',
    'cat-food-packaging',
    'brand-packaging-solutions',
    'NATIONAL_PACKAGING',
    'Temporary Stage 4 checkout verification fixture (Pan-India courier). Not real RAIS pricing.',
    'Dedicated QA test fixture item with configured test retail & wholesale pricing and test stock so Stage 4 cart, coupons, and nationwide packaging checkout can be verified without inventing prices on real RAIS SKUs.',
    '{"Type":"Stage 4 QA Fixture","Fulfilment":"NATIONAL_PACKAGING (Pan-India)","Remove Before Launch":"Yes"}',
    '100 Nos',
    'Bundle',
    1200,
    5,
    1,
    0, 0, 0, 0, 1, 1
  ),
  (
    'prod-qa-frz-fixture',
    'TEST-FRZ-001',
    '[QA Test Fixture] 50 km Frozen Test Pack',
    'qa-test-frozen-pack',
    'cat-chicken-nonveg',
    'brand-triken',
    'LOCAL_FROZEN',
    'Temporary Stage 4 checkout verification fixture (50 km Rayachoty only). Not real RAIS pricing.',
    'Dedicated QA test fixture item with configured test retail & wholesale pricing and test stock so Stage 4 50 km cold-chain enforcement and mixed-cart splits can be verified without inventing prices on real RAIS SKUs.',
    '{"Type":"Stage 4 QA Fixture","Fulfilment":"LOCAL_FROZEN (50 km Rayachoty)","Remove Before Launch":"Yes"}',
    '1 KG',
    'Pack',
    1000,
    10,
    1,
    0, 0, 0, 0, 1, 1
  )
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  slug = excluded.slug,
  short_description = excluded.short_description,
  description = excluded.description,
  is_active = 1,
  is_sample_placeholder = 1;

INSERT INTO product_images (id, product_id, image_url, alt_text, is_primary, is_placeholder, sort_order) VALUES
  ('img-qa-pkg-1', 'prod-qa-pkg-fixture', '/assets/placeholders/packaging-pizza.svg', 'QA packaging checkout fixture', 1, 1, 0),
  ('img-qa-frz-1', 'prod-qa-frz-fixture', '/assets/placeholders/frozen-momos.svg', 'QA frozen checkout fixture', 1, 1, 0)
ON CONFLICT(id) DO UPDATE SET
  image_url = excluded.image_url,
  alt_text = excluded.alt_text;

-- Test pricing (strictly scoped to TEST-* fixtures)
INSERT INTO product_prices (id, product_id, customer_tier, customer_user_id, min_qty, unit_price_paise, promo_price_paise, is_active) VALUES
  ('prc-qa-pkg-ret', 'prod-qa-pkg-fixture', 'RETAIL', NULL, 1, 45000, NULL, 1),
  ('prc-qa-pkg-b2b', 'prod-qa-pkg-fixture', 'WHOLESALE', NULL, 1, 36000, NULL, 1),
  ('prc-qa-pkg-b2b5', 'prod-qa-pkg-fixture', 'WHOLESALE', NULL, 5, 34000, NULL, 1),
  ('prc-qa-frz-ret', 'prod-qa-frz-fixture', 'RETAIL', NULL, 1, 25000, NULL, 1),
  ('prc-qa-frz-b2b', 'prod-qa-frz-fixture', 'WHOLESALE', NULL, 1, 20000, NULL, 1),
  ('prc-qa-frz-b2b5', 'prod-qa-frz-fixture', 'WHOLESALE', NULL, 5, 18500, NULL, 1)
ON CONFLICT(id) DO UPDATE SET
  unit_price_paise = excluded.unit_price_paise,
  is_active = 1;

INSERT INTO inventory (product_id, stock_qty, reserved_qty, low_stock_threshold) VALUES
  ('prod-qa-pkg-fixture', 100, 0, 10),
  ('prod-qa-frz-fixture', 100, 0, 10)
ON CONFLICT(product_id) DO UPDATE SET
  stock_qty = 100,
  reserved_qty = 0;

INSERT INTO coupons (
  id, code, description, discount_type, discount_value,
  min_order_paise, max_discount_paise, eligible_tier, usage_limit, is_active
) VALUES
  (
    'cpn-qa-test10',
    'TEST10',
    'Stage 4 QA test coupon — 10% off orders above Rs. 200 (max Rs. 150)',
    'PERCENT',
    10,
    20000,
    15000,
    'ALL',
    1000,
    1
  )
ON CONFLICT(id) DO UPDATE SET
  code = excluded.code,
  discount_value = excluded.discount_value,
  is_active = 1;
