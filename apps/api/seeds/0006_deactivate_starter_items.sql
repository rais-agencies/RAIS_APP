-- Deactivate the 8 sample [Starter] dummy products and the 2 empty starter-only categories
-- Keeps all 100 genuine RAIS Agencies SKUs across 13 active categories.

UPDATE products
SET is_active = 0
WHERE id IN (
  'prod-frz-fry-starter-1',
  'prod-momo-starter-1',
  'prod-ice-001',
  'prod-ice-002',
  'prod-sea-001',
  'prod-sea-002',
  'prod-pkg-str-01',
  'prod-pkg-str-02'
);

UPDATE categories
SET is_active = 0
WHERE id IN (
  'cat-ice-cream-desserts',
  'cat-frozen-seafood'
);
