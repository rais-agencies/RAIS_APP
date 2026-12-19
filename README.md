# RAIS Agencies — Online Commerce Platform

Mobile-first PWA and full-stack ecommerce platform for **RAIS Agencies, Rayachoty, Andhra Pradesh**.

- **Group A (`NATIONAL_PACKAGING`):** Food-service packaging (pizza boxes, burger boxes, food containers, paper cups, wrapping materials) shipped across India via courier.
- **Group B (`LOCAL_FROZEN`):** Cold-chain frozen foods (French fries, chicken nuggets, momos, frozen vegetables, cheese & dairy) strictly restricted to a **50 km radius** around RAIS Agencies, Rayachoty (`516269`).

---

## Architecture & No-Credit-Card Free Tier Stack

| Layer | Technology | Credit Card Required? | Notes |
| :--- | :--- | :--- | :--- |
| Frontend + PWA | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, `vite-plugin-pwa` | **No** (Cloudflare Pages Free) | Deployable directly to Cloudflare Pages; installable Android PWA. |
| Backend API | Cloudflare Workers + Hono + Zod | **No** (Workers Free: 100k req/day) | Stateless REST API reusable by Web PWA and future Android/iOS apps. |
| Relational DB | Cloudflare D1 (SQLite) | **No** (D1 Free on Workers Free plan) | Local SQLite emulation via `wrangler dev --local` requires no login. |
| Product Images | Static local assets (`apps/web/public/assets`) | **No** | **Note on Cloudflare R2:** R2 offers a 10 GB free allowance, *but Cloudflare requires a payment method on file for KYC/anti-abuse activation*. Therefore, initial builds store images as static assets and keep the `image_url` layer modular so R2 can be enabled later if desired. |
| Source Control | Git + GitHub | **No** | Independent RAIS-owned repository. |

---

## Monorepo Structure

```text
Rais_App/
├── apps/
│   ├── api/                 # Cloudflare Worker + Hono API + D1 migrations & seeds
│   │   ├── migrations/      # SQLite/D1 schema migrations (0001_initial_schema.sql)
│   │   ├── seeds/           # Clearly labeled Stage 1 sample dev seed
│   │   ├── src/             # Hono routes & delivery/catalog services
│   │   └── test/            # Vitest API service tests
│   └── web/                 # React + Vite + Tailwind + PWA storefront
│       ├── public/          # PWA icons, offline.html, clearly labeled placeholder SVGs
│       └── src/             # Components, pages, typed API client
├── packages/
│   └── shared/              # Shared constants, Haversine geo logic, TypeScript DTOs
├── scripts/
│   ├── dev.mjs              # Runs Worker API (:8787) and Vite Web (:5173) together
│   └── generate-assets.mjs  # Generates PWA PNG icons and placeholder SVG artwork
├── API_DOCUMENTATION.md
├── BUILD_STATUS.md
├── DATABASE_SCHEMA.md
└── README.md
```

---

## Local Development Setup

### Prerequisites
- Node.js `>= 20` (tested on `v24.18.0`)
- npm `>= 10` (tested on `11.16.0`)
- **No Cloudflare account or credit card required for local development.**

### 1. Install Dependencies
```bash
npm install
```
> If your npm configuration blocks postinstall scripts for `esbuild` or `workerd`, approve/run those build scripts when prompted or run `npm rebuild esbuild workerd`.

### 2. Apply Local D1 Migrations & Official RAIS Catalog Seed
```bash
npm run db:migrate:local
npm run db:seed:local
```

### 2b. Bootstrap a Local Admin Account (for Stage 3 Wholesale & Stage 5 Admin Dashboard)
```powershell
$env:ADMIN_PASSWORD="ChooseAStrongPassword!"
npm --workspace @rais/api run admin:bootstrap:local
```
Default local admin identifier: `admin@raisagencies.local` (or `9347453135`). Change credentials before production deployment.

### 3. Start Local Development (API + Frontend)
```bash
npm run dev
```
- **Storefront PWA (Vite):** `http://localhost:5173`
- **Cloudflare Worker API (Wrangler local + D1):** `http://127.0.0.1:8787`
  Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8787`.

### 4. Run Checks & Build
```bash
npm run typecheck
npm run test
npm run build
```

---

## Business Contact (Footer & Store Origin)
- **Business:** RAIS Agencies
- **Address:** Beside Indel Money Bank, Sundupalli Road, Near Reddies Colony, Rayachoty – 516269, Annamayya District, Andhra Pradesh
- **Coordinates (Origin):** `14.0583° N, 78.7517° E`
- **Phone:** `9347453135`
