# API Documentation — RAIS Agencies Worker API

Base local URL: `http://127.0.0.1:8787` (proxied at `/api` from `http://localhost:5173`)

All JSON responses follow a uniform envelope:
- Success: `{ "ok": true, "data": ... }` (or root fields on `/health`)
- Error: `{ "ok": false, "error": "Human-readable message" }`

---

## Live Endpoints (Stages 1–3)

### Health & Delivery
- `GET /api/v1/health` — Worker + D1 SQLite connectivity & table count.
- `GET /api/v1/delivery/check?pincode=516269` — Packaging courier serviceability + Haversine 50 km frozen check.
- `GET /api/v1/delivery/pincodes` — Verified PIN directory sorted by distance from Rayachoty.

### Catalog & Discovery (Role-Gated Retail vs Wholesale)
- `GET /api/v1/storefront/home`
- `GET /api/v1/catalog/products` (`q`, `fulfilment`, `category`, `brand`, `tag`, `availability`, `minPrice`, `maxPrice`, `sort`, `page`, `limit`)
- `GET /api/v1/catalog/categories/:slug`
- `GET /api/v1/catalog/products/:slug`
- `GET /api/v1/catalog/suggestions?q=...`
- `GET /api/v1/catalog/preview`
  > **Security Rule:** Public callers, retail accounts, and pending/rejected/suspended wholesale applicants receive `RETAIL` prices only. `WHOLESALE` prices and bulk slabs are joined & returned solely when the authenticated session belongs to an active user with `account_type = 'WHOLESALE'` AND `business_applications.status = 'APPROVED'`.

### Authentication (`/api/v1/auth/*`)
- `POST /api/v1/auth/register` — Registers a retail customer (`fullName`, `email` and/or `phone`, `password >= 8`). Sets HTTP-only `rais_session` cookie and returns `sessionToken`.
- `POST /api/v1/auth/login` — Authenticates email/phone + password with PBKDF2-SHA256 verification and IP-based brute-force protection.
- `POST /api/v1/auth/logout` — Revokes active session in D1 and clears cookie.

### Customer Account (`/api/v1/me/*`, Auth Required)
- `GET /api/v1/me` — Returns `{ user, wholesaleApplication, addresses, wishlistProductIds }`.
- `PATCH /api/v1/me` — Updates `fullName` and `preferredLanguage`.
- `POST /api/v1/me/addresses` / `DELETE /api/v1/me/addresses/:id` — Saved delivery address management.
- `POST /api/v1/me/wishlist/:productId` / `DELETE /api/v1/me/wishlist/:productId` — Saved product wishlist.
- `POST /api/v1/me/deletion-request` — Logs deletion request, marks `PENDING_DELETION`, revokes sessions, and audits action.

### Wholesale Business Registration (`/api/v1/wholesale/*`, Auth Required)
- `GET /api/v1/wholesale/status` — Current wholesale application & approval status.
- `POST /api/v1/wholesale/apply` — Submits business registration (`businessName`, `contactPerson`, `mobile`, `email`, `businessType`, `businessAddress`, `pincode`, optional `gstNumber`, `verificationNotes`).

### Admin Wholesale & Audit (`/api/v1/admin/*`, Active Admin Required)
- `GET /api/v1/admin/wholesale/applications?status=PENDING` — Lists business applications.
- `POST /api/v1/admin/wholesale/applications/:id/decision` — `{ action: "APPROVE" | "REJECT" | "SUSPEND", reason?: string }`. Atomically updates application status, user `account_type`, and `audit_logs`.
- `GET /api/v1/admin/audit-logs?limit=25` — Lists recent security/admin audit entries.

---

## Upcoming Endpoints (Stages 4–5)
- **Stage 4:** `/api/v1/cart`, `/api/v1/checkout/preview`, `/api/v1/orders`, `/api/v1/orders/:id/reorder`, `/api/v1/payments/verify`
- **Stage 5:** `/api/v1/admin/dashboard`, `/api/v1/admin/products`, `/api/v1/admin/orders`, `/api/v1/admin/reports/orders.csv`
