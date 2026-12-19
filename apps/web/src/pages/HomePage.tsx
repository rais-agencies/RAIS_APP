import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  Layers,
  Package,
  RefreshCw,
  SearchX,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Truck,
} from "lucide-react";
import type {
  CatalogPreviewItem,
  DeliveryCheckResult,
  FulfilmentType,
  PincodeQuickOption,
  StorefrontHomeResponse,
} from "@rais/shared";
import {
  checkDeliveryPincode,
  fetchApiHealth,
  fetchCatalogPreview,
  fetchStorefrontHome,
  fetchVerifiedPincodes,
  type HealthResponse,
} from "../lib/api";
import { CategoryCard } from "../components/CategoryCard";
import { DeliveryChecker } from "../components/DeliveryChecker";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { ProductPreviewCard } from "../components/ProductPreviewCard";
import { WholesaleCta } from "../components/WholesaleCta";

type FilterMode = "ALL" | FulfilmentType;

export function HomePage() {
  const [storeData, setStoreData] = useState<StorefrontHomeResponse | null>(null);
  const [quickPincodes, setQuickPincodes] = useState<PincodeQuickOption[]>([]);
  const [activeDelivery, setActiveDelivery] = useState<DeliveryCheckResult | null>(
    null,
  );
  const [health, setHealth] = useState<HealthResponse | null>(null);

  const [loadingHome, setLoadingHome] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);

  const [checkingPin, setCheckingPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("ALL");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [filteredItems, setFilteredItems] = useState<CatalogPreviewItem[] | null>(
    null,
  );
  const [searchingCatalog, setSearchingCatalog] = useState(false);

  const loadInitialData = useCallback(async () => {
    setLoadingHome(true);
    setHomeError(null);
    try {
      const [home, pincodes, defaultPinCheck, apiHealth] = await Promise.all([
        fetchStorefrontHome(),
        fetchVerifiedPincodes(),
        checkDeliveryPincode("516269"),
        fetchApiHealth(),
      ]);
      setStoreData(home);
      setQuickPincodes(pincodes.items);
      setActiveDelivery(defaultPinCheck);
      setHealth(apiHealth);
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
  }, [loadInitialData]);

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    filterMode !== "ALL" ||
    selectedCategory.length > 0;

  useEffect(() => {
    if (!hasActiveFilter) {
      setFilteredItems(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearchingCatalog(true);
      try {
        const res = await fetchCatalogPreview({
          q: searchQuery,
          fulfilment: filterMode,
          category: selectedCategory || undefined,
        });
        setFilteredItems(res.items);
      } catch {
        setFilteredItems([]);
      } finally {
        setSearchingCatalog(false);
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [hasActiveFilter, searchQuery, filterMode, selectedCategory]);

  const handleCheckPincode = async (pincode: string) => {
    setCheckingPin(true);
    setPinError(null);
    try {
      const result = await checkDeliveryPincode(pincode);
      setActiveDelivery(result);
    } catch (error) {
      setPinError(
        error instanceof Error ? error.message : "Failed to verify PIN code",
      );
    } finally {
      setCheckingPin(false);
    }
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const visibleCategories = useMemo(() => {
    if (!storeData) return [];
    if (filterMode === "ALL") return storeData.categories;
    return storeData.categories.filter((c) => c.fulfilmentType === filterMode);
  }, [storeData, filterMode]);

  return (
    <div id="top" className="min-h-screen bg-[#F8FAFC] text-[#070A11]">
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activeDelivery={activeDelivery}
        onScrollToSection={scrollToSection}
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 space-y-12 pt-6 sm:pt-8">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-[#070A11] text-white shadow-xl">
          <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E5B842]/35 bg-[#E5B842]/10 px-3.5 py-1.5 text-xs font-semibold text-[#E5B842]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                RAIS Agencies · Rayachoty, Andhra Pradesh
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
                Built for restaurants, cafes, QSR kitchens, retail stores, and homes.
                Order pizza boxes, meal containers, paper cups, and wraps nationwide—or
                get chilled fries, nuggets, momos, and dairy delivered fresh around
                Rayachoty.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => scrollToSection("packaging-section")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E5B842] px-5 py-3 text-sm font-bold text-[#070A11] hover:bg-[#f0c75a] transition cursor-pointer"
                >
                  <Package className="h-4 w-4" aria-hidden="true" />
                  Browse Packaging
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("frozen-section")}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/45 bg-[#38BDF8]/10 px-5 py-3 text-sm font-bold text-[#38BDF8] hover:bg-[#38BDF8]/20 transition cursor-pointer"
                >
                  <Snowflake className="h-4 w-4" aria-hidden="true" />
                  Browse Frozen (50 km)
                </button>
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
                  Pizza boxes, burger boxes, meal bowls, paper cups &amp; food wraps
                  dispatched via weight-based courier slabs across India.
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
                  Fries, chicken nuggets, momos, vegetables &amp; cheese kept strictly
                  under local cold-chain dispatch from Rayachoty (516269)—never
                  mixed into nationwide courier parcels.
                </p>
              </div>

              {storeData && (
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2.5">
                    <div className="text-lg font-extrabold text-white">
                      {storeData.stats.totalCategories}
                    </div>
                    <div className="text-[11px] text-slate-400">Categories</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2.5">
                    <div className="text-lg font-extrabold text-[#E5B842]">
                      {storeData.stats.verifiedPincodesCount}
                    </div>
                    <div className="text-[11px] text-slate-400">Seeded PINs</div>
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
              <span>{homeError}. Ensure the Cloudflare Worker API is running on port 8787.</span>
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
          onCheckPincode={handleCheckPincode}
        />

        {/* Category Navigation + Fulfilment Filter */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#C59824]">
                Shop by Product Group
              </div>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#070A11]">
                Categories across Packaging &amp; Frozen Foods
              </h2>
            </div>

            <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 self-start">
              {(
                [
                  { key: "ALL", label: "All Categories" },
                  { key: "NATIONAL_PACKAGING", label: "Packaging (India)" },
                  { key: "LOCAL_FROZEN", label: "Frozen (50 km)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setFilterMode(tab.key);
                    setSelectedCategory("");
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    filterMode === tab.key
                      ? "bg-[#070A11] text-[#E5B842]"
                      : "text-slate-600 hover:text-[#070A11]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loadingHome ? (
            <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-60 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              {visibleCategories.map((cat) => (
                <CategoryCard
                  key={cat.id}
                  category={cat}
                  isSelected={selectedCategory === cat.slug}
                  onSelect={(slug) => setSelectedCategory(slug)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Live Search / Filtered Results View */}
        {hasActiveFilter && (
          <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#070A11]">
                  Filtered Catalogue Preview
                </h2>
                <p className="text-xs text-slate-500">
                  {searchingCatalog
                    ? "Querying Cloudflare D1..."
                    : `${filteredItems?.length ?? 0} matching item(s)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setFilterMode("ALL");
                  setSelectedCategory("");
                }}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Reset Search &amp; Filters
              </button>
            </div>

            {filteredItems && filteredItems.length > 0 ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {filteredItems.map((item) => (
                  <ProductPreviewCard
                    key={item.id}
                    item={item}
                    activeDelivery={activeDelivery}
                  />
                ))}
              </div>
            ) : !searchingCatalog ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-12 px-4 text-center">
                <SearchX className="h-8 w-8 text-slate-400" />
                <h3 className="mt-3 text-sm font-bold text-[#070A11]">
                  No matching items found
                </h3>
                <p className="mt-1 max-w-md text-xs text-slate-500">
                  Try searching for pizza boxes, burger boxes, paper cups, fries,
                  nuggets, or momos, or clear the active filters.
                </p>
              </div>
            ) : null}
          </section>
        )}

        {/* Section A: Packaging Products (Nationwide) */}
        {!hasActiveFilter && storeData && (
          <section id="packaging-section" className="scroll-mt-32 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C59824]">
                  <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                  Pan-India Courier Fulfilment
                </div>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#070A11]">
                  Food-Service Packaging Preview
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Sample Stage 1 slots showing layout, pack specs, and courier rules.
                  Real RAIS SKUs, photos, and pricing are added via Admin in Stage 5.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {storeData.packagingPreviews.map((item) => (
                <ProductPreviewCard
                  key={item.id}
                  item={item}
                  activeDelivery={activeDelivery}
                />
              ))}
            </div>
          </section>
        )}

        {/* Section B: Frozen Food Products (50 km Rayachoty) */}
        {!hasActiveFilter && storeData && (
          <section id="frozen-section" className="scroll-mt-32 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0284C7]">
                  <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
                  50 km Rayachoty Cold-Chain Only
                </div>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#070A11]">
                  Frozen Food Catalogue Preview
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Eligible exclusively within {storeData.store.frozenRadiusKm} km of
                  Rayachoty ({storeData.store.pincode}). Test different PIN codes above
                  to see live eligibility updates on every frozen card.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {storeData.frozenPreviews.map((item) => (
                <ProductPreviewCard
                  key={item.id}
                  item={item}
                  activeDelivery={activeDelivery}
                />
              ))}
            </div>
          </section>
        )}

        {/* Honest Stage 1 Trust & Brand Architecture Notice */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
            <Layers className="h-5 w-5 text-[#C59824]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#070A11]">
              Separate Mixed-Cart Fulfilment
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Our D1 schema models orders and fulfilments separately so frozen items
              can never be routed onto standard national courier parcels.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
            <ShieldCheck className="h-5 w-5 text-[#0284C7]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#070A11]">
              Zero Fake Prices or Stock
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Stage 1 displays clearly labeled placeholder listings rather than
              fabricated retail prices, stock counters, ratings, or testimonials.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
            <Package className="h-5 w-5 text-[#070A11]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#070A11]">
              Installable Android PWA Ready
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Includes Web App Manifest, custom RAIS icons, service worker caching,
              and offline support—reusing the same backend for future Android &amp; iOS apps.
            </p>
          </div>
        </section>

        {/* Wholesale CTA */}
        <WholesaleCta />
      </main>

      <Footer health={health} />
    </div>
  );
}
