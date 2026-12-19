# Build Status — RAIS Agencies Commerce Platform

Last updated: Stage 2 completion

## Stage Roadmap

| Stage | Scope | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Stage 1** | Environment audit, monorepo architecture, full D1 relational schema (28 tables), Haversine 50 km engine, responsive PWA homepage, live PIN checker & local dev setup | **Completed** | Running locally with Wrangler + D1 + Vite. Sample preview items are explicitly labeled with zero invented prices/stock. |
| **Stage 2** | Dedicated Catalog & Category pages, multi-image Product Detail pages, live header Search suggestions, Search results page, Best Sellers/New Arrivals/Offers, Featured Brands, and persistent PIN checker modal | **Completed** | Built with URL-synced filters, server-side pagination, retail-only query isolation, and SPA PWA fallback. |
| **Stage 3** | Customer registration/login, PBKDF2 password hashing, HTTP-only/bearer sessions, Retail vs Wholesale registration, Admin approval gate | Pending | Next stage after Stage 2 verification. |
| **Stage 4** | Persistent cart, coupons, address management, mixed-cart fulfilment split, checkout, COD / modular test payment, reorder & order history | Pending | Server-side price, stock & 50 km frozen enforcement. |
| **Stage 5** | Admin dashboard: product CRUD, pricing/stock, CSV import/export, wholesale approvals, order & dual-fulfilment management, audit logs | Pending | Replaces sample placeholders with genuine RAIS inventory. |
| **Stage 6** | Security hardening, full 20-item acceptance suite, responsive/PWA installability audit, performance polish | Pending | Required before production readiness. |

---

## Stage 1 & 2 Architecture Decisions

1. **Separated Frontend (`apps/web` for Cloudflare Pages) & Backend (`apps/api` for Cloudflare Workers + D1):**
   Honors the requested stack directly and ensures future Android/iOS apps consume the exact same REST API and business rules.
2. **Cloudflare R2 Deferred (No Credit Card Constraint):**
   Verified that Cloudflare R2 requires a payment method on file for activation despite its 10 GB free allowance. Initial assets use static hosting under `apps/web/public/` with relative URLs in `product_images` so R2 or any S3-compatible bucket can be plugged in later without schema rewrites.
3. **Zero Fabricated Prices or Inventory:**
   `products.is_sample_placeholder = 1` items in `0001_dev_catalog_seed.sql` omit `product_prices` and live stock rows so the UI displays honest `"Price & stock pending RAIS Admin entry"` banners rather than invented rupee numbers.
4. **Database-Driven Delivery Rules:**
   Shipping charges, regional zones, Rayachoty origin coordinates (`14.0583, 78.7517`), 50 km radius limit, and verified Indian PIN directory all live in D1 (`delivery_settings`, `shipping_rules`, `pincode_directory`). Unknown PIN codes are not blindly marked serviceable.
5. **SPA PWA Routing:**
   Workbox `navigateFallback` points to `/index.html` so React Router deep links (`/catalog`, `/categories/:slug`, `/products/:slug`, `/search`) resolve cleanly inside installed PWAs.

---

## Launch Acceptance Test Matrix (20 Scenarios)

1. Guest browses packaging & sees retail prices — *Stage 2 catalog/detail routes complete; awaiting real RAIS prices in Stage 5*
2. Guest browses frozen products & sees retail prices — *Stage 2 catalog/detail routes complete; awaiting real RAIS prices in Stage 5*
3. Retail customer registration & order — *Stages 3–4*
4. Business wholesale registration submission — *Stage 3*
5. Admin approves wholesale registration — *Stage 5*
6. Approved business sees wholesale pricing — *Stage 3*
7. Unapproved business blocked from wholesale pricing — *Stage 2/3 (public API strictly isolates `RETAIL` tier)*
8. Packaging order accepted outside Rayachoty — *Stage 4 (PIN check logic live)*
9. Frozen order rejected outside 50 km — *Stage 4 (Haversine check live across cards, category & product detail)*
10. Frozen order accepted within 50 km — *Stage 4 (Haversine check live)*
11. Mixed cart splits fulfilment cleanly — *Stage 4 (schema & rules ready)*
12. Admin updates stock — *Stage 5*
13. Admin updates product pricing — *Stage 5*
14. Customer views order history — *Stage 4*
15. Customer reorders — *Stage 4*
16. Server-side price enforcement — *Stage 4*
17. Payment status tamper protection — *Stage 4*
18. Mobile & desktop responsive UI — *Stages 1–2 verified*
19. Installable PWA — *Stage 1 manifest, icons, service worker & Stage 2 SPA fallback*
20. No fake integrations or dead buttons — *Verified across Stages 1–2*
