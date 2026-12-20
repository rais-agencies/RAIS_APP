# Database Schema — Cloudflare D1 (SQLite)

Migration files:
- [`apps/api/migrations/0001_initial_schema.sql`](apps/api/migrations/0001_initial_schema.sql)
- [`apps/api/migrations/0002_cart_coupon.sql`](apps/api/migrations/0002_cart_coupon.sql) (adds persisted `coupon_code` on `carts`)

## Design Principles

- **Integer Money Storage:** All monetary amounts are stored in **paise** (`INTEGER`, e.g., `4000` = ₹40) to prevent floating-point rounding drift.
- **Historical Order Snapshots:** `order_items` snapshots `product_name_snapshot`, `sku_snapshot`, `pack_size_snapshot`, `unit_snapshot`, and `unit_price_paise`, and `orders` snapshots `shipping_address_snapshot_json`, so later product price or address edits never corrupt historical orders.
- **Dual Fulfilment Separation:** `orders` can contain 1 or 2 `fulfilments` rows (`NATIONAL_PACKAGING` and/or `LOCAL_FROZEN`), linked respectively to `shipments` (courier AWB/weight) or `local_deliveries` (origin/destination lat-lng & Haversine `distance_km`).
- **Database-Driven Delivery Rules:** Delivery origin, 50 km radius, local delivery charge, temporary frozen pause flag, shipping weight/zone slabs, and verified PIN coordinates are stored in `delivery_settings`, `shipping_rules`, and `pincode_directory`.

---

## Core Tables (28 Total)

### Identity, Auth & Wholesale Verification
1. `users` — Core user credentials (`email`/`phone` unique, `password_hash`, `role` [`CUSTOMER`,`ADMIN`,`STAFF`], `account_type` [`RETAIL`,`WHOLESALE`], `status`).
2. `sessions` — Active session tokens (`token_hash` unique, expiration, revocation timestamp).
3. `customer_profiles` — Display name, language preference (`en`/`te`), default address pointer.
4. `admin_users` — Admin role (`SUPER_ADMIN`, `OPERATIONS`, `CATALOG_MANAGER`), scoped permissions JSON, active status.
5. `business_applications` — Wholesale B2B onboarding (`business_name`, `business_type`, `gst_number`, `pincode`, `status` [`PENDING`,`APPROVED`,`REJECTED`,`SUSPENDED`], reviewer audit fields).
6. `addresses` — Saved delivery addresses with optional `latitude` / `longitude` for exact 50 km frozen verification.
7. `account_deletion_requests` — Customer account deletion workflow and audit status.

### Catalog, Pricing & Inventory
8. `categories` — Hierarchical categories tagged with `fulfilment_type`.
9. `brands` — Brand metadata (`is_featured`, `is_active`).
10. `products` — Core catalog items (`sku`, `slug`, `fulfilment_type` [`NATIONAL_PACKAGING`|`LOCAL_FROZEN`], `pack_size`, `unit`, `weight_grams`, `carton_quantity`, `min_order_qty`, `is_temporarily_unavailable`, `is_sample_placeholder`).
11. `product_images` — Multiple images per product with `is_primary` and `is_placeholder` flags.
12. `product_prices` — Separate `RETAIL` and `WHOLESALE` pricing tiers (`min_qty` bulk slabs, optional `customer_user_id` override, promotional price window). Strictly `unit_price_paise > 0`.
13. `inventory` — `stock_qty`, `reserved_qty`, and `low_stock_threshold` per product (`>= 0` checks).
14. `wishlists` — Customer saved product favorites `(user_id, product_id)`.

### Delivery Configuration & Serviceability
15. `delivery_settings` — Singleton config (`id = 1`) holding RAIS origin coordinates (`14.0583, 78.7517`), `frozen_radius_km` (`50.0`), local frozen fee, ETA text, and `frozen_temporarily_paused`.
16. `shipping_rules` — Zone (`LOCAL_AP_TG`, `SOUTH_INDIA`, `REST_OF_INDIA`) and weight-slab packaging courier pricing rules.
17. `pincode_directory` — Verified Indian PIN codes with city, district, state, zone, coordinates, `packaging_serviceable`, and `cod_available`.

### Carts, Orders, Fulfilments & Payments
18. `carts` — Active customer or guest carts (including persisted `coupon_code` carried through checkout).
19. `cart_items` — Line quantities per cart (`UNIQUE(cart_id, product_id)`).
20. `coupons` — Discount rules (`PERCENT` or `FLAT_PAISE`, tier eligibility, usage limits).
21. `orders` — Order header (`order_number` unique, `idempotency_key` unique to block duplicate orders, totals in paise, status, payment status).
22. `order_items` — Immutable line snapshots per order.
23. `fulfilments` — Per-fulfilment-type sub-record `(order_id, fulfilment_type)` tracking independent Packaging vs Frozen status and delivery fee.
24. `payments` — Payment records (`COD`, `MANUAL_TEST`, `RAZORPAY`, `CASHFREE`), `provider_payment_id` unique for idempotent webhook processing, `signature_verified`.
25. `shipments` — Nationwide courier tracking (`courier_name`, `awb_number`, `tracking_url`, `weight_grams`, timestamps).
26. `local_deliveries` — Local frozen dispatch record (`origin_lat`, `origin_lng`, `dest_lat`, `dest_lng`, `distance_km`, `delivery_slot`, driver contact).
27. `coupon_redemptions` — Tracks per-order coupon usage.

### Governance
28. `audit_logs` — Immutable admin & sensitive-change audit trail (`actor_user_id`, `action`, `entity_type`, `entity_id`, `before_json`, `after_json`).
