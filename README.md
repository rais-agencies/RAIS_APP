# RAIS Agencies — Online Commerce Platform

Mobile-first PWA and full-stack ecommerce platform for **RAIS Agencies, Rayachoty, Andhra Pradesh**.

- **Group A (`NATIONAL_PACKAGING`):** Food-service packaging (pizza boxes, burger boxes, food containers, paper cups, wrapping materials) shipped across India via courier.
- **Group B (`LOCAL_FROZEN`):** Cold-chain frozen foods (French fries, chicken nuggets, momos, frozen vegetables, cheese & dairy) strictly restricted to a **50 km radius** around RAIS Agencies, Rayachoty (`516269`).

---

## Architecture & No-Credit-Card Free Tier Stack

| Layer | Technology | Credit Card Required? | Notes |
| :--- | :--- | :--- | :--- |
| Frontend + PWA + Android | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, `vite-plugin-pwa`, Capacitor 9 Android | **No** (Cloudflare Pages Free / Local APK) | Deployable to Cloudflare Pages (PWA) and compiled into a real native Android `.apk` (`com.raisagencies.store`). |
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
│   │   ├── migrations/      # SQLite/D1 schema migrations (0001_initial_schema.sql, 0002_cart_coupon.sql)
│   │   ├── seeds/           # Dev fixtures + official 100-SKU RAIS catalog & retail prices (0002_rais_official_catalog.sql)
│   │   ├── src/             # Hono routes & delivery/catalog services
│   │   └── test/            # Vitest API service tests
│   └── web/                 # React + Vite + Tailwind + PWA storefront + Capacitor Android
│       ├── android/         # Native Android Studio / Gradle wrapper project (com.raisagencies.store)
│       ├── public/          # PWA icons, offline.html, official RAIS assets & editorial photos
│       └── src/             # Components, pages, typed API client
├── packages/
│   ├── shared/              # Shared constants, Haversine geo logic, formatters & TypeScript DTOs
├── scripts/
│   ├── build-android-apk.mjs # Auto-detects JDK 21, syncs Capacitor, compiles app-debug.apk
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

### 5. Live Cloudflare Production Deployment (Free Plan)
- **Storefront PWA (Cloudflare Pages):** `https://rais-store.pages.dev`
- **Backend Worker API (Cloudflare Workers):** `https://rais-agencies-api.rais-api.workers.dev`
- **Remote Database (Cloudflare D1, `apac`):** `rais-store-db`

```powershell
# Apply remote D1 migrations & catalog seed (first deploy or after schema/seed updates)
npm --workspace @rais/api run db:migrate:remote
npm --workspace @rais/api run db:seed:remote

# Create or rotate the production Admin user securely (prompted via env var)
$env:ADMIN_PASSWORD="ChooseAStrongProductionPassword!"
npm --workspace @rais/api run admin:bootstrap:remote

# Deploy Worker API & Pages storefront
npm --workspace @rais/api run deploy
$env:VITE_API_BASE_URL="https://rais-agencies-api.rais-api.workers.dev"
npm --workspace @rais/web run build
Remove-Item Env:VITE_API_BASE_URL
npm --workspace @rais/web run deploy
```

### 6. Build & Install Native Android App (`.apk`)
Requires JDK 21+ and Android SDK (no Google Play billing account needed for debug builds).
```powershell
# Bake your live HTTPS Worker URL (or local LAN IP for offline dev) into the APK:
$env:VITE_API_BASE_URL="https://rais-agencies-api.rais-api.workers.dev"
npm run android:apk

# Restore relative /api web bundle for local dev afterwards:
Remove-Item Env:VITE_API_BASE_URL
npm run build
```
Output APK: `apps/web/android/app/build/outputs/apk/debug/app-debug.apk`
- **Phone testing (anywhere via live API):** Copy `app-debug.apk` to your Android phone and install directly.
- **Same-Wi-Fi local testing / USB:** Build with `http://<YOUR-PC-LAN-IP>:8787` and run `npm --workspace @rais/api run dev:lan` (or tap **Server Settings** on a connection notice to point it to another Worker URL).

---

## Business Contact (Footer & Store Origin)
- **Business:** RAIS Agencies
- **Address:** Beside Indel Money Bank, Sundupalli Road, Near Reddies Colony, Rayachoty – 516269, Annamayya District, Andhra Pradesh
- **Coordinates (Origin):** `14.0583° N, 78.7517° E`
- **Phone:** `9347453135`
