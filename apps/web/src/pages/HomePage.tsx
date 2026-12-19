import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  ArrowDown,
  ArrowRight,
  Layers,
  Package,
  RefreshCw,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Tag,
  Truck,
} from "lucide-react";
import type { FulfilmentType, StorefrontHomeResponse } from "@rais/shared";
import { CategoryCard } from "../components/CategoryCard";
import { DeliveryChecker } from "../components/DeliveryChecker";
import { ProductPreviewCard } from "../components/ProductPreviewCard";
import { WholesaleCta } from "../components/WholesaleCta";
import { useAuth } from "../context/AuthContext";
import { useDelivery } from "../context/DeliveryContext";
import { fetchStorefrontHome } from "../lib/api";

type CategoryFilterMode = "ALL" | FulfilmentType;
type HighlightTab = "best_sellers" | "new_arrivals" | "offers";

export function HomePage() {
  const {
    activeDelivery,
    quickPincodes,
    checkingPin,
    pinError,
    checkPincode,
  } = useDelivery();
  const { user } = useAuth();

  const [storeData, setStoreData] = useState<StorefrontHomeResponse | null>(null);
  const [loadingHome, setLoadingHome] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] =
    useState<CategoryFilterMode>("ALL");
  const [highlightTab, setHighlightTab] = useState<HighlightTab>("best_sellers");

  const loadInitialData = useCallback(async () => {
    setLoadingHome(true);
    setHomeError(null);
    try {
      const home = await fetchStorefrontHome();
      setStoreData(home);
    } catch (error) {
      setHomeError(
        error instanceof Error
          ? error.message
          : "Could not connect to the RAIS Worker API",
      );
    } finally {
      setLoadingHome(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData, user?.wholesaleApproved]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const visibleCategories = useMemo(() => {
    if (!storeData) return [];
    if (categoryFilter === "ALL") return storeData.categories;
    return storeData.categories.filter(
      (c) => c.fulfilmentType === categoryFilter,
    );
  }, [storeData, categoryFilter]);

  const highlightItems = useMemo(() => {
    if (!storeData) return [];
    if (highlightTab === "best_sellers") return storeData.bestSellers;
    if (highlightTab === "new_arrivals") return storeData.newArrivals;
    return storeData.specialOffers;
  }, [storeData, highlightTab]);

  const featuredBrands = useMemo(() => {
    if (!storeData) return [];
    const featured = storeData.brands.filter((b) => b.isFeatured);
    return (featured.length > 0 ? featured : storeData.brands).slice(0, 8);
  }, [storeData]);

  return (
    <div className="space-y-12">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[#070A11] text-white shadow-xl">
        <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5B842]/35 bg-[#E5B842]/10 px-3.5 py-1.5 text-xs font-semibold text-[#E5B842]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              RAIS Agencies · Rayachoty Depot Hub (516269)
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.12]">
              Food Packaging across{" "}
              <span className="text-[#E5B842]">India</span>.{" "}
              <span className="block sm:inline">
                Cold-Chain Frozen within{" "}
                <span className="text-[#38BDF8]">50 km</span>.
              </span>
            </h1>

            <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-slate-300">
              Official 100-SKU distributor catalog for restaurants, cafes, QSR
              kitchens, bakeries, and homes. Order packaging, sauces, syrups, and
              spices nationwide—or get -18°C frozen snacks, fries, momos, and
              mozzarella delivered around Rayachoty.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/catalog?fulfilment=NATIONAL_PACKAGING"
                className="inline-flex items-center gap-2 rounded-xl bg-[#E5B842] px-5 py-3 text-sm font-bold text-[#070A11] hover:bg-[#f0c75a] transition"
              >
                <Package className="h-4 w-4" aria-hidden="true" />
                Packaging &amp; Pantry
              </Link>
              <Link
                to="/catalog?fulfilment=LOCAL_FROZEN"
                className="inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/45 bg-[#38BDF8]/10 px-5 py-3 text-sm font-bold text-[#38BDF8] hover:bg-[#38BDF8]/20 transition"
              >
                <Snowflake className="h-4 w-4" aria-hidden="true" />
                Frozen (50 km)
              </Link>
              <button
                type="button"
                onClick={() => scrollToSection("delivery-checker")}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-white hover:bg-white/10 transition cursor-pointer"
              >
                Verify PIN Code
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Dual Fulfilment Overview Matrix */}
          <div className="lg:col-span-5 grid gap-3.5">
            <div className="rounded-2xl border border-[#E5B842]/30 bg-white/5 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E5B842]">
                  <Truck className="h-4 w-4" aria-hidden="true" />
                  Group A · NATIONAL_PACKAGING
                </span>
                <span className="rounded-full bg-[#E5B842]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#E5B842]">
                  Pan-India
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Pizza &amp; burger boxes, chicken buckets, butter paper, sauces,
                syrups &amp; spices shipped across India.
              </p>
            </div>

            <div className="rounded-2xl border border-[#38BDF8]/30 bg-white/5 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                  <Snowflake className="h-4 w-4" aria-hidden="true" />
                  Group B · LOCAL_FROZEN
                </span>
                <span className="rounded-full bg-[#38BDF8]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#38BDF8]">
                  50 km Radius
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                TRIKEN momos, ITC &amp; Godrej snacks, McCain &amp; Amul fries,
                Milky Mist cheese &amp; bakery buns kept under -18°C local
                Rayachoty cold-chain.
              </p>
            </div>

            {storeData && (
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2.5">
                  <div className="text-lg font-extrabold text-white">
                    {storeData.stats.configuredProductsCount}
                  </div>
                  <div className="text-[11px] text-slate-400">Official SKUs</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2.5">
                  <div className="text-lg font-extrabold text-[#E5B842]">
                    {storeData.brands.length}
                  </div>
                  <div className="text-[11px] text-slate-400">Partner Brands</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2.5">
                  <div className="text-lg font-extrabold text-[#38BDF8]">
                    {storeData.store.frozenRadiusKm} km
                  </div>
                  <div className="text-[11px] text-slate-400">Frozen Limit</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Connection Error State */}
      {homeError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900"
        >
          <div>
            <strong className="font-bold">API Connection Error: </strong>
            <span>
              {homeError}. Ensure the Cloudflare Worker API is running on port
              8787.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void loadInitialData()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-900 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Live PIN-Code Delivery Checker */}
      <DeliveryChecker
        result={activeDelivery}
        quickPincodes={quickPincodes}
        isChecking={checkingPin}
        error={pinError}
        onCheckPincode={checkPincode}
      />

      {/* Popular Categories */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#C59824]">
              8 Official RAIS Departments
            </div>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#070A11]">
              Popular Categories
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
              {(
                [
                  { key: "ALL", label: "All Categories" },
                  { key: "NATIONAL_PACKAGING", label: "Packaging & Pantry" },
                  { key: "LOCAL_FROZEN", label: "Frozen (50 km)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCategoryFilter(tab.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    categoryFilter === tab.key
                      ? "bg-[#070A11] text-[#E5B842]"
                      : "text-slate-600 hover:text-[#070A11]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Link
              to="/catalog"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#070A11] hover:underline"
            >
              All 100 SKUs
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {loadingHome ? (
          <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-60 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {visibleCategories.map((cat) => (
              <CategoryCard key={cat.id} category={cat} />
            ))}
          </div>
        )}
      </section>

      {/* Best Sellers / New Arrivals / Special Offers */}
      {storeData && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#C59824]">
                Curated Highlights
              </div>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#070A11]">
                Best Sellers, New Arrivals &amp; Offers
              </h2>
            </div>

            <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 self-start">
              {(
                [
                  { key: "best_sellers", label: "Best Sellers" },
                  { key: "new_arrivals", label: "New Arrivals" },
                  { key: "offers", label: "Special Offers" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setHighlightTab(tab.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    highlightTab === tab.key
                      ? "bg-[#070A11] text-[#E5B842]"
                      : "text-slate-600 hover:text-[#070A11]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {highlightItems.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {highlightItems.map((item) => (
                <ProductPreviewCard key={item.id} item={item} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
              No active promotional offers are configured yet. Promotional prices
              will appear here automatically once set in RAIS Admin (Stage 5).
            </div>
          )}
        </section>
      )}

      {/* Section A: Packaging Products (Nationwide) */}
      {storeData && (
        <section id="packaging-section" className="scroll-mt-32 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C59824]">
                <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                Pan-India Courier Fulfilment
              </div>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#070A11]">
                Food Packaging, Sauces, Syrups &amp; Spices
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Genuine RAIS food-service packaging, sauces, crushes, and spice
                lines available for nationwide dispatch.
              </p>
            </div>
            <Link
              to="/catalog?fulfilment=NATIONAL_PACKAGING"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#070A11] hover:underline shrink-0"
            >
              Browse All Packaging &amp; Pantry
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {storeData.packagingPreviews.map((item) => (
              <ProductPreviewCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* Section B: Frozen Food Products (50 km Rayachoty) */}
      {storeData && (
        <section id="frozen-section" className="scroll-mt-32 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0284C7]">
                <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
                50 km Rayachoty -18°C Cold-Chain Only
              </div>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#070A11]">
                Frozen Snacks, Fries, Dairy &amp; Bakery
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Delivered exclusively within {storeData.store.frozenRadiusKm} km of
                Rayachoty ({storeData.store.pincode}). Test different PIN codes to
                see live eligibility updates on every frozen card.
              </p>
            </div>
            <Link
              to="/catalog?fulfilment=LOCAL_FROZEN"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#070A11] hover:underline shrink-0"
            >
              Browse All Frozen
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {storeData.frozenPreviews.map((item) => (
              <ProductPreviewCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* Featured Brands */}
      {featuredBrands.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#C59824]">
                Official Brand Allocations
              </div>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#070A11]">
                Featured Brands
              </h2>
            </div>
            <Link
              to="/catalog"
              className="text-xs font-bold text-[#070A11] hover:underline"
            >
              All {storeData?.brands.length ?? 0} Brands →
            </Link>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredBrands.map((brand) => (
              <Link
                key={brand.id}
                to={`/catalog?brand=${encodeURIComponent(brand.slug)}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 hover:border-[#E5B842] transition"
              >
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-2 text-sm font-bold text-[#070A11] truncate">
                    <Tag className="h-4 w-4 shrink-0 text-[#C59824]" />
                    <span className="truncate">{brand.name}</span>
                  </div>
                </div>
                <span className="shrink-0 rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-bold text-[#070A11]">
                  {brand.productCount ?? 0}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Platform Guarantees */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
          <Layers className="h-5 w-5 text-[#C59824]" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[#070A11]">
            Separate Mixed-Cart Fulfilment
          </h3>
          <p className="text-xs leading-relaxed text-slate-600">
            Our D1 schema models orders and fulfilments separately so frozen
            items can never be routed onto standard national courier parcels.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
          <ShieldCheck className="h-5 w-5 text-[#0284C7]" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[#070A11]">
            Role-Gated Wholesale Security
          </h3>
          <p className="text-xs leading-relaxed text-slate-600">
            PBKDF2 password hashing, HTTP-only sessions, and server-side
            wholesale pricing isolation protect B2B pricing from public access.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
          <Package className="h-5 w-5 text-[#070A11]" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[#070A11]">
            Installable Android PWA Ready
          </h3>
          <p className="text-xs leading-relaxed text-slate-600">
            Includes Web App Manifest, custom RAIS icons, service worker
            caching, and SPA routing—reusing the same backend for Android &amp;
            iOS apps.
          </p>
        </div>
      </section>

      {/* Wholesale CTA */}
      <WholesaleCta />
    </div>
  );
}
