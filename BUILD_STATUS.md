# Build Status — RAIS Agencies Commerce Platform

Last updated: Stage 6 completion (All 6 core development stages implemented and verified locally)

## Stage Roadmap

| Stage | Scope | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Stage 1** | Environment audit, monorepo architecture, full D1 relational schema (28 tables), Haversine 50 km engine, responsive PWA homepage, live PIN checker & local dev setup | **Completed** | Running locally with Wrangler + D1 + Vite. |
| **Stage 2** | Dedicated Catalog & Category pages, multi-image Product Detail pages, live header Search suggestions, Search results page, Best Sellers/New Arrivals/Offers, Featured Brands, and persistent PIN checker modal | **Completed** | Built with URL-synced filters, server-side pagination, and SPA PWA fallback. |
| **Stage 3** | Official 100-SKU RAIS Catalog import, Customer Registration/Login (PBKDF2 + HTTP-only/Bearer sessions), Account & Address/Wishlist management, Wholesale Business Registration, Admin Approval Console & Backend Role-Gated Wholesale Pricing | **Completed** | Wholesale pricing stays hidden from guests and unapproved accounts on the server. |
| **Stage 4** | Persistent Cart (with guest-to-user merge & persisted coupons), Weight/Zone Shipping & 50 km Frozen Validation, Mixed-Cart Fulfilment Split (`NATIONAL_PACKAGING` + `LOCAL_FROZEN`), Checkout (`COD` / `MANUAL_TEST`), Order History & One-Click Reorder | **Completed** | Verified across 85 priced official RAIS SKUs plus 15 trade-quote SKUs (QA fixtures deactivated from public storefront catalog). |
| **Stage 5** | Full Admin Operations Console: Sales/Order KPIs dashboard, Product CRUD + inline quick pricing/stock/unavailability edits, CSV bulk export/import, Orders + Controlled Payment Reconciliation + Independent Packaging/Frozen dispatch, Customer & Wholesale Approvals, Categories & Brands, Coupons & Delivery settings, CSV order reports & Audit history | **Completed** | Protected by server-side `requireAdmin` RBAC (`401`/`403`) + audit logging + frontend AdminLayout guard. |
| **Stage 6** | Security hardening (`rateLimit` middleware, private `no-store` cache headers, IDOR & tamper tests), `ErrorBoundary`, React lazy-loading code-splitting (`~32%` smaller initial bundle), PWA manifest/Workbox hardening & 20-item acceptance suite | **Completed** | All 36 automated tests (`8` shared + `28` API) pass locally. Real Razorpay/Cashfree keys & full India courier PIN imports remain separate production add-ons. |
| **Cloudflare Live Hosting** | Remote D1 (`rais-store-db`, APAC), Worker API (`https://rais-agencies-api.rais-api.workers.dev`), & Cloudflare Pages PWA (`https://rais-store.pages.dev`) | **Deployed Live** | Migrated (`0001`, `0002`), seeded with 100 official SKUs (`85` retail priced), Workers observability enabled (`logs` + `traces`), and `COD` enabled in `APP_ENV=production`. |
| **Visual Redesign** | Full frontend redesign benchmarked against NYORK: editorial hero banner, separate Nationwide Packaging & 50 km Frozen Food sections, NYORK-inspired category/brand discovery, PDPs, search overlay, cart drawer & mobile bottom nav | **Completed** | Verified across `1280x800` desktop and `390x844` mobile with 0 horizontal overflow and 0 broken images. |
| **Android APK (Phase 8)** | Capacitor 9 native Android wrapper (`com.raisagencies.store`) with `#070A11` RAIS splash PNGs, Android 12+ SplashScreen theme, light-over-dark edge-to-edge status bar & `env(safe-area-inset-*)` padding, hardware Back button handling (`@capacitor/app`), HTTP-safe UUID fallback & debug APK compilation | **Completed (Debug APK)** | Compiled `apps/web/android/app/build/outputs/apk/debug/app-debug.apk` locally with Gradle 9.8.2 + Temurin JDK 21. |

*(Post-QA polish commit applied after desktop `1440×900`, mobile `390×844`, and admin Playwright verification passes: human-readable status/IST/address formatters in `@rais/shared`, Cartesian order-count fix, left-joined low-stock watchlist, 25-row product pagination, and zero placeholder fixture leaks.)*

---

## Launch Acceptance Test Matrix (20 Scenarios)

1. Guest browses packaging & sees retail prices — **Verified** (Official RAIS packaging SKUs display verified retail INR rates across homepage, catalog & PDPs)
2. Guest browses frozen products & sees retail prices — **Verified** (Official RAIS frozen/dairy SKUs display verified retail INR rates; quote-only items show `Trade Quote`)
3. Retail customer registration & order — **Verified** (`/login`, `/checkout`, `orders`)
4. Business wholesale registration submission — **Verified** (`/wholesale`, `POST /api/v1/wholesale/apply`)
5. Admin approves wholesale registration — **Verified** (`/admin/wholesale` & `/admin/customers`)
6. Approved business sees wholesale pricing — **Verified** (`₹360` / `₹200` on fixtures, unit + browser verified)
7. Unapproved business blocked from wholesale pricing — **Verified** (server omits wholesale prices unless `APPROVED`)
8. Packaging order accepted outside Rayachoty — **Verified** (Tirupati `517501`, `checkoutPackagingOnly`)
9. Frozen order rejected outside 50 km — **Verified** (Tirupati `517501` = `86.11 km`, frozen blocked)
10. Frozen order accepted within 50 km — **Verified** (Rayachoty `516269` = `0.00 km`, ₹40 cold-chain)
11. Mixed cart splits fulfilment cleanly — **Verified** (1 order -> independent `shipments` & `local_deliveries`)
12. Admin updates stock — **Verified** (`/admin/products` inline quick-save, modal & CSV import persisted in D1)
13. Admin updates product pricing — **Verified** (`/admin/products` retail & wholesale INR rates persisted in D1)
14. Customer views order history — **Verified** (`/orders`, `/orders/:id` reflecting live courier AWB & local slot updates)
15. Customer reorders — **Verified** (`POST /api/v1/orders/:id/reorder`)
16. Server-side price enforcement — **Verified** (`security_acceptance_stage6.test.ts` + `createOrderFromCart`)
17. Payment status tamper protection — **Verified** (`POST /api/v1/payments/verify` returns `403`; controlled capture via `/api/v1/admin/orders/:id/payment`)
18. Mobile & desktop responsive UI — **Verified** (`390x844` mobile & `1280x800` desktop verified with 0 horizontal overflow)
19. Installable PWA — **Verified** (`dist/manifest.webmanifest` standalone icon config, `dist/sw.js` Workbox SW & `dist/offline.html`)
20. No fake integrations or dead buttons — **Verified** (`COD` & clearly labeled `MANUAL_TEST`; external gateways remain cleanly unconfigured until merchant keys exist)
