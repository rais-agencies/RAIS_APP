-- Curated Deal of the Day flags on existing stocked SKUs that carry real multi-pack slab pricing (no invented prices)
UPDATE products
SET is_deal_of_day = 1,
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE sku IN (
  'CHICKEN-002',
  'VEG-002',
  'DAIRY-003',
  'PKG-005',
  'SAUCE-003',
  'SPICE-001'
)
  AND is_active = 1;
