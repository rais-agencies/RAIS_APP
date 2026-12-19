# API Documentation — RAIS Agencies Worker API

Base local URL: `http://127.0.0.1:8787` (proxied at `/api` from `http://localhost:5173`)

All JSON responses follow a uniform envelope:
- Success: `{ "ok": true, "data": ... }` (or root fields on `/health`)
- Error: `{ "ok": false, "error": "Human-readable message" }`

---

## Stage 1 Live Endpoints

### 1. `GET /api/v1/health`
Verifies Cloudflare Worker health and executes a live query against Cloudflare D1 (`sqlite_master`) to confirm database connectivity.

**Response (`200 OK`):**
```json
{
  "ok": true,
  "service": "rais-agencies-api",
  "environment": "development",
  "database": {
    "connected": true,
    "tableCount": 28
  },
  "timestamp": "2026-12-19T12:25:00.000Z"
}
```

### 2. `GET /api/v1/storefront/home`
Returns RAIS store origin metadata, active categories, sample packaging & frozen preview items, brands, and database summary counts.
- **Security Guarantee:** Strictly queries `RETAIL` tier pricing only (`WHOLESALE` prices are never queried or serialized on public endpoints).

### 3. `GET /api/v1/catalog/preview`
Filters and searches active catalog items from D1.
- **Query Parameters:**
  - `q` (optional, max 120 chars): matches product name, short description, category, brand, or SKU.
  - `fulfilment` (optional): `ALL` | `NATIONAL_PACKAGING` | `LOCAL_FROZEN`.
  - `category` (optional): category slug (e.g. `pizza-boxes`, `french-fries`).
  - `limit` (optional, `1`–`60`, default `24`).

### 4. `GET /api/v1/delivery/check?pincode=516269`
Evaluates both Packaging (Pan-India courier) and Frozen (50 km Rayachoty cold-chain) eligibility from D1 (`delivery_settings`, `pincode_directory`, `shipping_rules`).
- Validates 6-digit Indian PIN code (`^[1-9][0-9]{5}$`).
- Computes straight-line Haversine distance from RAIS Agencies (`14.0583, 78.7517`).
- Returns `UNVERIFIED_PINCODE` / `COORDINATES_REQUIRED` for unknown PIN codes instead of assuming serviceability.
- Returns `OUTSIDE_50KM_RADIUS` for distances `> 50 km` and `TEMPORARILY_PAUSED` when paused by Admin.

### 5. `GET /api/v1/delivery/pincodes`
Returns verified PIN directory entries sorted by distance from Rayachoty, used for quick testing and location selection.

---

## Upcoming Endpoints (Stages 2–5)
- **Stage 2:** `/api/v1/products`, `/api/v1/products/:slug`, `/api/v1/categories/:slug`
- **Stage 3:** `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/logout`, `/api/v1/me`, `/api/v1/wholesale/apply`
- **Stage 4:** `/api/v1/cart`, `/api/v1/addresses`, `/api/v1/checkout/preview`, `/api/v1/orders`, `/api/v1/orders/:id/reorder`, `/api/v1/payments/verify`
- **Stage 5:** `/api/v1/admin/dashboard`, `/api/v1/admin/products`, `/api/v1/admin/wholesale-applications`, `/api/v1/admin/orders`, `/api/v1/admin/reports/orders.csv`, `/api/v1/admin/audit-logs`
