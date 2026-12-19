# Build Status — RAIS Agencies Commerce Platform

Last updated: Stage 5 completion

## Stage Roadmap

| Stage | Scope | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Stage 1** | Environment audit, monorepo architecture, full D1 relational schema (28 tables), Haversine 50 km engine, responsive PWA homepage, live PIN checker & local dev setup | **Completed** | Running locally with Wrangler + D1 + Vite. |
| **Stage 2** | Dedicated Catalog & Category pages, multi-image Product Detail pages, live header Search suggestions, Search results page, Best Sellers/New Arrivals/Offers, Featured Brands, and persistent PIN checker modal | **Completed** | Built with URL-synced filters, server-side pagination, and SPA PWA fallback. |
| **Stage 3** | Official 100-SKU RAIS Catalog import, Customer Registration/Login (PBKDF2 + HTTP-only/Bearer sessions), Account & Address/Wishlist management, Wholesale Business Registration, Admin Approval Console & Backend Role-Gated Wholesale Pricing | **Completed** | Wholesale pricing stays hidden from guests and unapproved accounts on the server. |
| **Stage 4** | Persistent Cart (with guest-to-user merge), Coupons (`TEST10`), Weight/Zone Shipping & 50 km Frozen Validation, Mixed-Cart Fulfilment Split (`NATIONAL_PACKAGING` + `LOCAL_FROZEN`), Checkout (`COD` / `MANUAL_TEST`), Order History & One-Click Reorder | **Completed** | QA fixtures (`TEST-PKG-001`, `TEST-FRZ-001`) allow end-to-end verification without inventing real RAIS prices. |
| **Stage 5** | Full Admin Operations Console: Sales/Order KPIs dashboard, Product CRUD + inline quick pricing/stock/unavailability edits, CSV bulk export/import, Orders + Controlled Payment Reconciliation + Independent Packaging/Frozen dispatch, Customer & Wholesale Approvals, Categories & Brands, Coupons & Delivery settings, CSV order reports & Audit history | **Completed** | Protected by server-side `requireAdmin` RBAC (`401`/`403`) + audit logging + frontend AdminLayout guard. |
| **Stage 6** | Security hardening, full 20-item acceptance suite, responsive/PWA installability audit, payment/courier gateway configuration | Pending | Next stage: comprehensive launch QA & production readiness audit. |

---

## Launch Acceptance Test Matrix (20 Scenarios)

1. Guest browses packaging & sees retail prices — *Stage 2/3 catalog live; QA fixture priced; Admin UI ready for real SKUs*
2. Guest browses frozen products & sees retail prices — *Stage 2/3 catalog live; QA fixture priced; Admin UI ready for real SKUs*
3. Retail customer registration & order — **Verified in Stage 4**
4. Business wholesale registration submission — **Verified in Stage 3**
5. Admin approves wholesale registration — **Verified in Stage 3**
6. Approved business sees wholesale pricing — **Verified in Stages 3–4**
7. Unapproved business blocked from wholesale pricing — **Verified in Stage 3**
8. Packaging order accepted outside Rayachoty — **Verified in Stage 4** (`checkoutPackagingOnly` & Pan-India courier)
9. Frozen order rejected outside 50 km — **Verified in Stage 4** (Tirupati `517501` blocked)
10. Frozen order accepted within 50 km — **Verified in Stage 4** (Rayachoty `516269` accepted)
11. Mixed cart splits fulfilment cleanly — **Verified in Stage 4 & Stage 5** (1 order -> 2 independent `fulfilments` + `shipments` + `local_deliveries`)
12. Admin updates stock — **Verified in Stage 5** (`/admin/products` inline quick-save, full modal, and CSV import)
13. Admin updates product pricing — **Verified in Stage 5** (`/admin/products` retail & wholesale INR pricing)
14. Customer views order history — **Verified in Stage 4** (`/orders`, `/orders/:id`)
15. Customer reorders — **Verified in Stage 4** (`POST /api/v1/orders/:id/reorder`)
16. Server-side price enforcement — **Verified in Stage 4** (`createOrderFromCart` resolves prices strictly in D1)
17. Payment status tamper protection — **Verified in Stages 4–5** (`POST /api/v1/payments/verify` returns `403`; controlled updates strictly under `/api/v1/admin/orders/:id/payment`)
18. Mobile & desktop responsive UI — **Verified Stages 1–5** (`390x844` & desktop verified)
19. Installable PWA — *Verified Stages 1–2 (re-audit in Stage 6)*
20. No fake integrations or dead buttons — **Verified Stages 1–5**
