# API Documentation — RAIS Agencies Worker API

Base local URL: `http://127.0.0.1:8787` (proxied at `/api` from `http://localhost:5173`)

All JSON responses follow a uniform envelope:
- Success: `{ "ok": true, "data": ... }` (or root fields on `/health`)
- Error: `{ "ok": false, "error": "Human-readable message" }`

---

## Live Endpoints (Stages 1 & 2)

### 1. `GET /api/v1/health`
Verifies Cloudflare Worker health and executes a live query against Cloudflare D1 (`sqlite_master`) to confirm database connectivity.

### 2. `GET /api/v1/storefront/home`
Returns RAIS store origin metadata, active categories, packaging & frozen previews, best sellers, new arrivals, active special offers, featured brands, and database summary counts.
- **Security Guarantee:** Strictly queries `RETAIL` tier pricing only (`WHOLESALE` prices are never queried or serialized on public endpoints).

### 3. `GET /api/v1/catalog/products`
Paginated product discovery endpoint for `/catalog` and `/search`.
- **Query Parameters:**
  - `q` (optional, max 120 chars): matches product name, short/full description, category, brand, or SKU.
  - `fulfilment`: `ALL` | `NATIONAL_PACKAGING` | `LOCAL_FROZEN`.
  - `category`: category slug.
  - `brand`: brand slug.
  - `tag`: `all` | `featured` | `best_seller` | `new_arrival` | `offers`.
  - `availability`: `all` | `in_stock` | `priced_only`.
  - `minPrice` / `maxPrice`: numeric price bounds in INR rupees.
  - `sort`: `popular` | `newest` | `price_asc` | `price_desc` | `name_asc`.
  - `page` (default `1`), `limit` (`1`–`48`, default `12`).
- **Response Data:** `{ items, pagination: { page, limit, total, totalPages }, facets: { categories, brands, fulfilmentCounts } }`.

### 4. `GET /api/v1/catalog/categories/:slug`
Returns `{ category, items, pagination, facets }` for a category slug (`404` if missing/inactive). Accepts the same filter, sort, and pagination parameters.

### 5. `GET /api/v1/catalog/products/:slug`
Returns full product detail for `/products/:slug`:
- Product specs (`specifications` key-value map), weight, pack size, unit, MOQ, carton qty
- Multi-image gallery (`images` sorted by `is_primary DESC, sort_order ASC`)
- Category & brand summary
- Retail pricing status & `wholesaleAccess: { visible: false, message: ... }`
- Up to 4 `relatedItems`

### 6. `GET /api/v1/catalog/suggestions?q=...`
Fast search autocomplete returning matching `categories` (up to 4), `brands` (up to 3), and `products` (up to 6).

### 7. `GET /api/v1/catalog/preview`
Legacy lightweight preview filter endpoint kept backwards-compatible with Stage 1 callers.

### 8. `GET /api/v1/delivery/check?pincode=516269`
Evaluates both Packaging (Pan-India courier) and Frozen (50 km Rayachoty cold-chain) eligibility from D1 (`delivery_settings`, `pincode_directory`, `shipping_rules`).
- Validates 6-digit Indian PIN code (`^[1-9][0-9]{5}$`).
- Computes straight-line Haversine distance from RAIS Agencies (`14.0583, 78.7517`).
- Returns `UNVERIFIED_PINCODE` / `COORDINATES_REQUIRED` for unknown PIN codes instead of assuming serviceability.

### 9. `GET /api/v1/delivery/pincodes`
Returns verified PIN directory entries sorted by distance from Rayachoty.

---

## Upcoming Endpoints (Stages 3–5)
- **Stage 3:** `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/logout`, `/api/v1/me`, `/api/v1/wholesale/apply`
- **Stage 4:** `/api/v1/cart`, `/api/v1/addresses`, `/api/v1/checkout/preview`, `/api/v1/orders`, `/api/v1/orders/:id/reorder`, `/api/v1/payments/verify`
- **Stage 5:** `/api/v1/admin/dashboard`, `/api/v1/admin/products`, `/api/v1/admin/wholesale-applications`, `/api/v1/admin/orders`, `/api/v1/admin/reports/orders.csv`, `/api/v1/admin/audit-logs`
