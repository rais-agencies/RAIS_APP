# Build Status — RAIS Agencies Commerce Platform

Last updated: Stage 3 completion + Official 100-SKU RAIS Catalog import

## Stage Roadmap

| Stage | Scope | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Stage 1** | Environment audit, monorepo architecture, full D1 relational schema (28 tables), Haversine 50 km engine, responsive PWA homepage, live PIN checker & local dev setup | **Completed** | Running locally with Wrangler + D1 + Vite. |
| **Stage 2** | Dedicated Catalog & Category pages, multi-image Product Detail pages, live header Search suggestions, Search results page, Best Sellers/New Arrivals/Offers, Featured Brands, and persistent PIN checker modal | **Completed** | Built with URL-synced filters, server-side pagination, and SPA PWA fallback. |
| **Stage 3** | Official 100-SKU RAIS Catalog import, Customer Registration/Login (PBKDF2 + HTTP-only/Bearer sessions), Account & Address/Wishlist management, Wholesale Business Registration, Admin Approval Console & Backend Role-Gated Wholesale Pricing | **Completed** | Wholesale pricing stays hidden from guests and unapproved accounts on the server. |
| **Stage 4** | Persistent cart, coupons, checkout, mixed-cart fulfilment split, COD / modular test payment, reorder & order history | Pending | Next stage after Stage 3 verification. |
| **Stage 5** | Full Admin dashboard: product CRUD, retail & wholesale pricing entry, inventory management, CSV import/export, order & dual-fulfilment management | Pending | Sets real INR prices and numeric stock counts across the 100 SKUs. |
| **Stage 6** | Security hardening, full 20-item acceptance suite, responsive/PWA installability audit, performance polish | Pending | Required before production readiness. |

---

## Stage 1–3 Architecture Decisions

1. **Separated Frontend (`apps/web` for Cloudflare Pages) & Backend (`apps/api` for Cloudflare Workers + D1):**
   Honors the requested stack directly and ensures future Android/iOS apps consume the exact same REST API and business rules.
2. **Official 100-SKU Catalog (`0002_rais_official_catalog.sql`):**
   Imported all 100 genuine RAIS products, 8 categories, 34 partner brands, HSN codes, pack sizes, and original product photography URLs from `https://rais-agencies-rct.github.io/`. Retail and wholesale prices remain uninvented until Stage 5 Admin setup.
3. **Cloudflare R2 Deferred (No Credit Card Constraint):**
   Verified that Cloudflare R2 requires a payment method on file for activation despite its 10 GB free allowance. Current product photos reference RAIS's official GitHub Pages assets with local SVG fallbacks.
4. **Database-Driven Delivery Rules:**
   Shipping charges, regional zones, Rayachoty origin coordinates (`14.0583, 78.7517`), 50 km radius limit, and verified Indian PIN directory all live in D1.
5. **PBKDF2 + SHA-256 Session Auth & Wholesale Gate:**
   Passwords hash via Web Crypto `PBKDF2-SHA256` (`100,000` iterations, random 16-byte salt). Session tokens are stored as SHA-256 hashes in D1 `sessions` supporting both HTTP-only cookies and `Authorization: Bearer` headers.

---

## Launch Acceptance Test Matrix (20 Scenarios)

1. Guest browses packaging & sees retail prices — *Stage 2/3 catalog live; prices pending Stage 5 Admin*
2. Guest browses frozen products & sees retail prices — *Stage 2/3 catalog live; prices pending Stage 5 Admin*
3. Retail customer registration & order — *Registration live in Stage 3; Order checkout in Stage 4*
4. Business wholesale registration submission — **Verified in Stage 3** (`/wholesale` -> `POST /api/v1/wholesale/apply`)
5. Admin approves wholesale registration — **Verified in Stage 3** (`/admin/wholesale` -> `POST /api/v1/admin/wholesale/applications/:id/decision`)
6. Approved business sees wholesale pricing — **Verified in Stage 3** (backend unit + live flow)
7. Unapproved business blocked from wholesale pricing — **Verified in Stage 3** (server-side tier isolation)
8. Packaging order accepted outside Rayachoty — *PIN logic live; Checkout in Stage 4*
9. Frozen order rejected outside 50 km — *Haversine check live across cards & detail; Checkout in Stage 4*
10. Frozen order accepted within 50 km — *Haversine check live; Checkout in Stage 4*
11. Mixed cart splits fulfilment cleanly — *Stage 4*
12. Admin updates stock — *Stage 5*
13. Admin updates product pricing — *Stage 5*
14. Customer views order history — *Stage 4*
15. Customer reorders — *Stage 4*
16. Server-side price enforcement — *Stage 4*
17. Payment status tamper protection — *Stage 4*
18. Mobile & desktop responsive UI — *Verified Stages 1–3*
19. Installable PWA — *Verified Stages 1–2*
20. No fake integrations or dead buttons — *Verified Stages 1–3*
