# API Documentation — RAIS Agencies Worker API

- **Production Worker URL:** `https://rais-agencies-api.rais-api.workers.dev`
- **Production Pages Storefront:** `https://rais-store.pages.dev`
- **Local Development URL:** `http://127.0.0.1:8787` (proxied at `/api` from `http://localhost:5173`)

All JSON responses follow a uniform envelope:
- Success: `{ "ok": true, "data": ... }` (or root fields on `/health`)
- Error: `{ "ok": false, "error": "Human-readable message" }`

---

## Security & Rate Limiting (Stage 6)
- Security headers applied to all API responses (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`).
- CORS permits `https://rais-store.pages.dev` (plus `*.rais-store.pages.dev` preview URLs) and Capacitor Android origins (`http://localhost`, `https://localhost`, `capacitor://localhost`) alongside `localhost:5173`, exposing `X-Cart-Token` and accepting `Authorization: Bearer <token>` and `X-Cart-Token` headers for cross-origin sessions.
- Private routes (`/api/v1/auth/*`, `/api/v1/me/*`, `/api/v1/admin/*`, `/api/v1/orders/*`, `/api/v1/cart/*`, `/api/v1/wholesale/*`, `/api/v1/payments/*`) and authenticated requests send `Cache-Control: private, no-store, max-age=0`; catalog & storefront responses emit `Vary: Cookie, Authorization`.
- Per-IP sliding-window rate limiting returns HTTP `429` + `Retry-After` on `POST /api/v1/auth/login` (`15/min`), `POST /api/v1/auth/register` (`10/min`), `POST /api/v1/orders` (`15/min`), `/api/v1/wholesale/apply` (`10/min`), and `/api/v1/payments/verify` (`15/min`).

---

## Live Endpoints (Stages 1–6)

### Health & Delivery
- `GET /api/v1/health`
- `GET /api/v1/delivery/check?pincode=516269`
- `GET /api/v1/delivery/pincodes`

### Catalog & Discovery (Role-Gated Retail vs Wholesale)
- `GET /api/v1/storefront/home`
- `GET /api/v1/catalog/products`
- `GET /api/v1/catalog/categories/:slug`
- `GET /api/v1/catalog/products/:slug`
- `GET /api/v1/catalog/suggestions?q=...`
- `GET /api/v1/catalog/preview`

### Authentication (`/api/v1/auth/*`)
- `GET /api/v1/auth/session` — Non-error (`200`) session hydration check.
- `POST /api/v1/auth/register` — Registers customer and merges any guest cart.
- `POST /api/v1/auth/login` — Authenticates customer/admin and merges any guest cart.
- `POST /api/v1/auth/logout`

### Customer Account (`/api/v1/me/*`, Auth Required)
- `GET / PATCH /api/v1/me`
- `POST /api/v1/me/addresses`, `POST /api/v1/me/addresses/:id/default`, `DELETE /api/v1/me/addresses/:id`
- `GET /api/v1/me/wishlist`, `POST / DELETE /api/v1/me/wishlist/:productId`
- `POST /api/v1/me/deletion-request`

### Wholesale & Admin (`/api/v1/wholesale/*`, `/api/v1/admin/*`)
- `GET /api/v1/wholesale/status`, `POST /api/v1/wholesale/apply`
- `GET /api/v1/admin/wholesale/applications`, `POST /api/v1/admin/wholesale/applications/:id/decision`, `GET /api/v1/admin/audit-logs`

### Cart, Checkout, Orders & Payments (Stage 4)
- `GET /api/v1/cart?pincode=...&coupon=...` — Returns separated `packagingGroup` & `frozenGroup`, weight-based courier shipping, 50 km frozen eligibility, coupon calculation, and server-verified totals. Supports guest `rais_cart` cookie / `X-Cart-Token` header.
- `POST /api/v1/cart/items` — Validates active product, configured tier pricing, `min_order_qty`, and stock before adding.
- `PATCH /api/v1/cart/items/:productId` — Updates quantity (0 removes) with stock/MOQ checks.
- `PUT /api/v1/cart/coupon` — Persists or clears the cart's active coupon code across reloads and checkout.
- `DELETE /api/v1/cart/items/:productId`, `DELETE /api/v1/cart`
- `GET /api/v1/payments/config` — Returns enabled payment options (`COD`, `MANUAL_TEST`, unconfigured gateways).
- `POST /api/v1/payments/verify` — Strictly blocks customers from self-marking `COD` / `MANUAL_TEST` as `PAID` (`403 Forbidden`).
- `POST /api/v1/orders` — Requires auth + `Idempotency-Key`. Resolves prices, stock, coupon, and 50 km frozen rules strictly on server. Supports `checkoutPackagingOnly: true` for mixed carts outside 50 km. Atomically deducts stock and creates `orders`, `order_items` snapshots, separate `fulfilments`, `shipments` / `local_deliveries`, `payments`, and `audit_logs`.
- `GET /api/v1/orders` — Lists authenticated customer's order history.
- `GET /api/v1/orders/:id` — Returns order detail with independent Packaging & Frozen fulfilment statuses.
- `POST /api/v1/orders/:id/reorder` — Re-adds available order items back into active cart with stock & price validation.

### Admin Operations Console (`/api/v1/admin/*`, Active Admin Role Required — Stage 5)
- `GET /api/v1/admin/dashboard` — Sales/order totals, Retail vs Wholesale counts, Packaging vs Frozen fulfilment counts, active SKUs, low-stock threshold alerts, and pending B2B count.
- `GET / POST / PUT /api/v1/admin/products`, `PATCH /api/v1/admin/products/:id/quick` — Full product CRUD, multi-image URL management, and inline retail/wholesale INR price, stock, active & temporary unavailability updates.
- `GET /api/v1/admin/products/export.csv`, `POST /api/v1/admin/products/import-csv` — RFC-4180 CSV product bulk export (with spreadsheet formula neutralization) & SKU-keyed bulk import.
- `GET / POST /api/v1/admin/categories`, `GET / POST /api/v1/admin/brands` — Category & brand management.
- `GET /api/v1/admin/orders`, `GET /api/v1/admin/orders/:id` — Filtered order queue and full split-fulfilment inspection.
- `PATCH /api/v1/admin/orders/:id/status` — Order workflow progression with optional atomic inventory restoration on `CANCELLED` / `REFUNDED`.
- `PATCH /api/v1/admin/orders/:id/payment` — Controlled admin payment reconciliation / refund status recording.
- `PATCH /api/v1/admin/fulfilments/:id/packaging` — Independent courier name, AWB number, tracking URL & shipment dispatch status for `NATIONAL_PACKAGING` fulfilments.
- `PATCH /api/v1/admin/fulfilments/:id/frozen` — Independent local delivery slot, driver & cold-chain dispatch status for `LOCAL_FROZEN` fulfilments.
- `GET /api/v1/admin/reports/orders.csv` — CSV sales & order report export.
- `GET /api/v1/admin/customers`, `GET /api/v1/admin/customers/:id/orders`, `PATCH /api/v1/admin/customers/:id/status` — Customer directory, order history lookup, and account suspend/activate controls (with active session revocation).
- `GET / POST /api/v1/admin/coupons`, `PATCH /api/v1/admin/coupons/:id/toggle` — Coupon creation and activation toggle.
- `GET /api/v1/admin/delivery`, `PUT /api/v1/admin/delivery/settings`, `PUT /api/v1/admin/delivery/shipping-rules/:id`, `POST /api/v1/admin/delivery/pincodes` — 50 km frozen radius/charge/pause configuration, weight-slab shipping rules, and serviceable PIN code directory updates.
