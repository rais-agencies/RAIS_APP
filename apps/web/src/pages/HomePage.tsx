import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  Building2,
  Clock,
  MapPin,
  RefreshCw,
  Snowflake,
  Truck,
} from "lucide-react";
import type {
  CategorySummary,
  PersonalizedStorefrontResponse,
  StorefrontHomeResponse,
} from "@rais/shared";
import { ProductPreviewCard } from "../components/ProductPreviewCard";
import { SkeletonBlock } from "../components/Skeletons";
import { useAuth } from "../context/AuthContext";
import { useDelivery } from "../context/DeliveryContext";
import { useThemeLanguage } from "../context/ThemeLanguageContext";
import {
  fetchPersonalizedStorefront,
  fetchStorefrontHome,
  getConfiguredApiBase,
  isNativeApp,
  setNativeApiBase,
} from "../lib/api";

function CategoryTile({ category }: { category: CategorySummary }) {
  const isFrozen = category.fulfilmentType === "LOCAL_FROZEN";
  const fallbackImg = isFrozen
    ? "/assets/placeholders/frozen-coldchain-view.svg"
    : "/assets/placeholders/packaging-spec-view.svg";
  const [imgSrc, setImgSrc] = useState(category.imageUrl || fallbackImg);

  return (
    <Link
      to={`/categories/${category.slug}`}
      className="tap-spring group flex flex-col items-center text-center gap-1"
    >
      <div className="w-full aspect-square overflow-hidden rounded-2xl border border-black/6 bg-white p-1.5 shadow-2xs transition group-hover:border-[#E5B842] dark:border-white/10 dark:bg-white">
        <img
          src={imgSrc}
          alt={category.name}
          width={140}
          height={140}
          loading="eager"
          decoding="async"
          onError={() => {
            if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
          }}
          className="h-full w-full rounded-lg object-contain transition-transform duration-300 group-hover:scale-[1.06]"
        />
      </div>
      <span className="line-clamp-2 min-h-[2rem] text-[10px] sm:text-[11px] font-bold leading-tight text-[#171717] dark:text-[#F8FAFC] group-hover:text-[#B98916] dark:group-hover:text-[#E5B842]">
        {category.name}
      </span>
    </Link>
  );
}

export function HomePage() {
  const { activeDelivery, setPinModalOpen } = useDelivery();
  const { user, loadingAuth } = useAuth();
  const { recentlyViewedIds } = useThemeLanguage();

  const [storeData, setStoreData] = useState<StorefrontHomeResponse | null>(
    null,
  );
  const [personalized, setPersonalized] =
    useState<PersonalizedStorefrontResponse | null>(null);
  const [loadingHome, setLoadingHome] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [catTab, setCatTab] = useState<"all" | "frozen" | "packaging">("all");
  const [nativeUrlDraft, setNativeUrlDraft] = useState(() =>
    getConfiguredApiBase(),
  );
  const [showAdvancedEndpoint, setShowAdvancedEndpoint] = useState(false);

  const loadInitialData = useCallback(async () => {
    setLoadingHome(true);
    setHomeError(null);
    try {
      const home = await fetchStorefrontHome();
      setStoreData(home);
    } catch (err) {
      setHomeError(
        err instanceof Error ? err.message : "Failed to load RAIS store",
      );
    } finally {
      setLoadingHome(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (loadingAuth) return;
    let active = true;
    fetchPersonalizedStorefront(activeDelivery?.pincode)
      .then((res) => {
        if (active) setPersonalized(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [loadingAuth, user?.id, activeDelivery?.pincode]);

  const frozenCategories = useMemo(
    () =>
      (storeData?.categories ?? []).filter(
        (c) => c.fulfilmentType === "LOCAL_FROZEN",
      ),
    [storeData],
  );

  const packagingCategories = useMemo(
    () =>
      (storeData?.categories ?? []).filter(
        (c) => c.fulfilmentType === "NATIONAL_PACKAGING",
      ),
    [storeData],
  );

  const fullCatalogPool = useMemo(() => {
    if (!storeData) return [];
    return [
      ...storeData.bestSellers,
      ...storeData.packagingPreviews,
      ...storeData.frozenPreviews,
      ...storeData.specialOffers,
    ];
  }, [storeData]);

  const continueShoppingItems = useMemo(() => {
    if (personalized && personalized.recentlyViewed.length > 0) {
      return personalized.recentlyViewed;
    }
    if (!storeData || recentlyViewedIds.length === 0) return [];
    const map = new Map(fullCatalogPool.map((p) => [p.id, p]));
    return recentlyViewedIds
      .map((id) => map.get(id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 6);
  }, [personalized, storeData, fullCatalogPool, recentlyViewedIds]);

  const featuredBrands = useMemo(() => {
    if (!storeData) return [];
    const featured = storeData.brands.filter((b) => b.isFeatured);
    return (featured.length > 0 ? featured : storeData.brands).slice(0, 10);
  }, [storeData]);

  const frozenEligible = activeDelivery ? activeDelivery.frozen.eligible : true;

  return (
    <div className="mx-auto max-w-7xl min-w-0 space-y-5 sm:space-y-7 px-3 sm:px-6 pt-2.5 sm:pt-5">
      {homeError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900"
        >
          <div className="flex items-center justify-between gap-3">
            <span>{homeError}</span>
            <button
              type="button"
              onClick={() => void loadInitialData()}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-rose-900 px-3 py-1.5 font-bold text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
          {isNativeApp() && (
            <div className="border-t border-rose-200/80 pt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowAdvancedEndpoint((v) => !v)}
                className="font-semibold text-rose-900 underline"
              >
                {showAdvancedEndpoint ? "Hide Settings" : "Server Settings"}
              </button>
              {showAdvancedEndpoint && (
                <div className="flex gap-2 flex-1 ml-3">
                  <input
                    type="url"
                    value={nativeUrlDraft}
                    onChange={(e) => setNativeUrlDraft(e.target.value)}
                    placeholder="https://rais-agencies-api.rais-api.workers.dev"
                    className="flex-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs text-[#171717]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setNativeApiBase(nativeUrlDraft);
                      window.location.reload();
                    }}
                    className="rounded-lg bg-[#070A11] px-3 py-1 font-bold text-[#E5B842]"
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile Quick Delivery Mode & PIN Context Strip */}
      <div className="lg:hidden flex items-center justify-between gap-2 rounded-2xl border border-black/8 bg-white px-3 py-2 text-[11px] shadow-2xs dark:border-white/10 dark:bg-[#111827]">
        <button
          type="button"
          onClick={() => setPinModalOpen(true)}
          className="flex min-w-0 items-center gap-1.5 font-bold text-[#171717] dark:text-white cursor-pointer"
        >
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E5B842]" />
          <span className="truncate">
            {activeDelivery?.location?.city
              ? `${activeDelivery.location.city} (${activeDelivery.pincode})`
              : `PIN ${activeDelivery?.pincode ?? "516269"}`}
            {" · "}
            <span className="font-semibold text-[#737373] dark:text-slate-300">
              {frozenEligible ? "Frozen Today + India Boxes" : "Pan-India Packaging Only"}
            </span>
          </span>
        </button>

        <div className="inline-flex shrink-0 rounded-full bg-[#F4F4F2] p-0.5 text-[10px] font-extrabold dark:bg-white/10">
          <Link
            to="/catalog?fulfilment=LOCAL_FROZEN"
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[#0284C7] hover:bg-white dark:text-[#38BDF8] dark:hover:bg-[#070A11]"
          >
            <Snowflake className="h-3 w-3" />
            <span className="hidden sm:inline">50 km Frozen</span>
            <span className="sm:hidden">Frozen</span>
          </Link>
          <Link
            to="/catalog?fulfilment=NATIONAL_PACKAGING"
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[#8F6B13] hover:bg-white dark:text-[#E5B842] dark:hover:bg-[#070A11]"
          >
            <Truck className="h-3 w-3" />
            <span className="hidden sm:inline">India Packaging</span>
            <span className="sm:hidden">Boxes</span>
          </Link>
        </div>
      </div>

      {/* Compact Storefront Promo Banner */}
      <section className="overflow-hidden rounded-2xl border border-black/8 bg-white shadow-xs dark:border-white/10 dark:bg-[#0D1322]">
        <div className="grid lg:grid-cols-12 lg:items-center">
          <div className="hidden lg:block lg:col-span-6 p-7 space-y-3.5">
            <button
              type="button"
              onClick={() => setPinModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5B842]/45 bg-[#FBF7EB] px-3 py-1 text-[11px] font-bold text-[#7D5E0D] dark:bg-[#E5B842]/15 dark:text-[#E5B842] cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>
                {activeDelivery?.pincode ?? "516269"} ·{" "}
                {frozenEligible
                  ? "Packaging + 50 km Frozen Ready"
                  : "All-India Packaging Only"}
              </span>
            </button>

            <h1 className="font-display text-3xl font-bold tracking-tight leading-tight text-[#12141A] dark:text-white">
              Frozen Foods &amp; Restaurant Packaging
            </h1>

            <p className="text-sm text-[#52525B] dark:text-slate-300">
              Direct retail &amp; wholesale store by RAIS Agencies. Pan-India shipping
              for boxes and supplies; 50 km cold-chain delivery for frozen foods.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                to="/catalog?fulfilment=LOCAL_FROZEN"
                className="tap-spring inline-flex items-center gap-1.5 rounded-xl bg-[#070A11] px-4 py-2.5 text-xs font-extrabold text-[#38BDF8] hover:bg-slate-900"
              >
                <Snowflake className="h-3.5 w-3.5" />
                <span>Shop Frozen</span>
              </Link>
              <Link
                to="/catalog?fulfilment=NATIONAL_PACKAGING"
                className="tap-spring inline-flex items-center gap-1.5 rounded-xl border border-[#E5B842]/55 bg-[#FBF7EB] px-4 py-2.5 text-xs font-extrabold text-[#7D5E0D] hover:bg-[#F5ECCF] dark:bg-[#E5B842]/15 dark:text-[#E5B842]"
              >
                <Truck className="h-3.5 w-3.5" />
                <span>Shop Packaging</span>
              </Link>
              <Link
                to="/catalog?tag=offers"
                className="tap-spring inline-flex items-center gap-1 rounded-xl border border-black/10 px-3.5 py-2.5 text-xs font-bold text-[#12141A] dark:border-white/15 dark:text-white"
              >
                Deals →
              </Link>
            </div>
          </div>

          <div className="relative h-36 sm:h-48 lg:col-span-6 lg:h-[265px] w-full overflow-hidden">
            <img
              src="/assets/editorial/hero-poster.webp"
              alt="RAIS Agencies packaging boxes and frozen foods"
              width={900}
              height={600}
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070A11]/88 via-[#070A11]/20 to-transparent lg:hidden" />
            <div className="lg:hidden absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
              <div className="min-w-0 text-white">
                <p className="font-mono-tech text-[9px] font-bold uppercase tracking-wider text-[#E5B842]">
                  RAIS Agencies · Retail &amp; Trade
                </p>
                <h1 className="font-display text-[15px] font-bold leading-tight">
                  Frozen &amp; Packaging Store
                </h1>
              </div>

              <div className="flex shrink-0 gap-1.5">
                <Link
                  to="/catalog?fulfilment=LOCAL_FROZEN"
                  className="tap-spring inline-flex items-center gap-1 rounded-full bg-[#38BDF8] px-2.5 py-1 text-[10.5px] font-extrabold text-[#070A11]"
                >
                  Frozen
                </Link>
                <Link
                  to="/catalog?fulfilment=NATIONAL_PACKAGING"
                  className="tap-spring inline-flex items-center gap-1 rounded-full bg-[#E5B842] px-2.5 py-1 text-[10.5px] font-extrabold text-[#070A11]"
                >
                  Boxes
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Hyperpure-Style Top Regular Buys (Signed-in Repeat Kitchen Orders First) */}
      {personalized && personalized.frequentlyPurchased.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-1.5 font-display text-sm sm:text-lg font-bold text-[#12141A] dark:text-white">
              <Clock className="h-4 w-4 text-[#B98916] dark:text-[#E5B842]" />
              Your Regular Buys
            </h2>
            <Link
              to="/orders"
              className="text-xs font-extrabold text-[#12141A] dark:text-[#E5B842]"
            >
              Order History →
            </Link>
          </div>
          <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1">
            {personalized.frequentlyPurchased.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="w-[162px] sm:w-[190px] shrink-0 snap-start"
              >
                <ProductPreviewCard
                  item={item}
                  activeDelivery={activeDelivery}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Shop by Category — Compact Filterable Visual Grid */}
      <section aria-label="Shop by Category" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-full border border-black/10 bg-white p-0.5 text-[11px] font-bold dark:border-white/15 dark:bg-[#111827]">
            {(
              [
                { id: "all", label: "All" },
                { id: "frozen", label: "Frozen (50 km)" },
                { id: "packaging", label: "Packaging" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCatTab(tab.id)}
                className={`rounded-full px-2.5 py-1 transition cursor-pointer ${
                  catTab === tab.id
                    ? "bg-[#070A11] text-[#E5B842] dark:bg-[#E5B842] dark:text-[#070A11]"
                    : "text-[#737373] dark:text-slate-300"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <Link
            to="/catalog"
            className="text-xs font-extrabold text-[#070A11] dark:text-[#E5B842] hover:underline"
          >
            Full Catalog →
          </Link>
        </div>

        {loadingHome && !storeData ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <SkeletonBlock className="h-5 w-32 rounded-md" />
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8 sm:gap-3">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="space-y-1">
                    <SkeletonBlock className="aspect-square rounded-xl" />
                    <SkeletonBlock className="mx-auto h-8 w-3/4 rounded-md" />
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <SkeletonBlock className="h-5 w-40 rounded-md" />
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-7 sm:gap-3">
                {Array.from({ length: 7 }).map((_, idx) => (
                  <div key={idx} className="space-y-1">
                    <SkeletonBlock className="aspect-square rounded-xl" />
                    <SkeletonBlock className="mx-auto h-8 w-3/4 rounded-md" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {(catTab === "all" || catTab === "frozen") &&
              frozenCategories.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284C7] dark:text-[#38BDF8]">
                      <Snowflake className="h-3.5 w-3.5" />
                      Frozen &amp; Dairy
                    </h2>
                    <Link
                      to="/catalog?fulfilment=LOCAL_FROZEN"
                      className="text-[11px] font-bold text-[#737373] hover:text-[#0284C7]"
                    >
                      All →
                    </Link>
                  </div>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8 sm:gap-3">
                    {frozenCategories.map((cat) => (
                      <CategoryTile key={cat.id} category={cat} />
                    ))}
                  </div>
                </div>
              )}

            {(catTab === "all" || catTab === "packaging") &&
              packagingCategories.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#8F6B13] dark:text-[#E5B842]">
                      <Truck className="h-3.5 w-3.5" />
                      Packaging &amp; Supplies
                    </h2>
                    <Link
                      to="/catalog?fulfilment=NATIONAL_PACKAGING"
                      className="text-[11px] font-bold text-[#737373] hover:text-[#8F6B13]"
                    >
                      All →
                    </Link>
                  </div>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-7 sm:gap-3">
                    {packagingCategories.map((cat) => (
                      <CategoryTile key={cat.id} category={cat} />
                    ))}
                  </div>
                </div>
              )}
          </div>
        )}
      </section>

      {/* Best Sellers — Compact Horizontal Swipe Rail on Mobile, 4-Col on Desktop */}
      {storeData && storeData.bestSellers.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base sm:text-xl font-bold text-[#12141A] dark:text-white">
              Best Sellers
            </h2>
            <Link
              to="/catalog?tag=best_seller"
              className="text-xs font-extrabold text-[#12141A] hover:text-[#B98916] dark:text-[#E5B842]"
            >
              View All →
            </Link>
          </div>
          <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible">
            {storeData.bestSellers.slice(0, 8).map((item, idx) => (
              <div
                key={item.id}
                className="w-[164px] sm:w-auto shrink-0 snap-start"
              >
                <ProductPreviewCard
                  item={item}
                  activeDelivery={activeDelivery}
                  eager={idx < 4}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Split Frozen vs Packaging Compact Preview Rows */}
      {storeData && (
        <div className="grid gap-4 lg:grid-cols-2 min-w-0">
          <section
            id="frozen-section"
            className="scroll-mt-24 min-w-0 overflow-hidden rounded-2xl border border-[#38BDF8]/30 bg-[#F4FAFE] dark:bg-[#0B1726] p-3.5 sm:p-5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-1.5 font-display text-sm sm:text-lg font-bold text-[#12141A] dark:text-white">
                <Snowflake className="h-4 w-4 text-[#0284C7] dark:text-[#38BDF8]" />
                Frozen Essentials · 50 km
              </h2>
              <Link
                to="/catalog?fulfilment=LOCAL_FROZEN"
                className="shrink-0 text-xs font-extrabold text-[#0284C7] dark:text-[#38BDF8] hover:underline"
              >
                All →
              </Link>
            </div>
            <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1">
              {storeData.frozenPreviews.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="w-[158px] sm:w-[185px] shrink-0 snap-start"
                >
                  <ProductPreviewCard
                    item={item}
                    activeDelivery={activeDelivery}
                  />
                </div>
              ))}
            </div>
          </section>

          <section
            id="packaging-section"
            className="scroll-mt-24 min-w-0 overflow-hidden rounded-2xl border border-[#E5B842]/35 bg-[#FBF8F0] dark:bg-[#131722] p-3.5 sm:p-5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-1.5 font-display text-sm sm:text-lg font-bold text-[#12141A] dark:text-white">
                <Truck className="h-4 w-4 text-[#8F6B13] dark:text-[#E5B842]" />
                Packaging &amp; Boxes · India
              </h2>
              <Link
                to="/catalog?fulfilment=NATIONAL_PACKAGING"
                className="shrink-0 text-xs font-extrabold text-[#8F6B13] dark:text-[#E5B842] hover:underline"
              >
                All →
              </Link>
            </div>
            <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1">
              {storeData.packagingPreviews.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="w-[158px] sm:w-[185px] shrink-0 snap-start"
                >
                  <ProductPreviewCard
                    item={item}
                    activeDelivery={activeDelivery}
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Recently Viewed Row (Guest & Session Continuation) */}
      {continueShoppingItems.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-1.5 font-display text-sm sm:text-lg font-bold text-[#12141A] dark:text-white">
              <Clock className="h-4 w-4 text-[#B98916] dark:text-[#E5B842]" />
              Recently Viewed
            </h2>
            <Link
              to="/catalog"
              className="text-xs font-extrabold text-[#12141A] dark:text-[#E5B842]"
            >
              View All →
            </Link>
          </div>
          <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1">
            {continueShoppingItems.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="w-[162px] sm:w-[190px] shrink-0 snap-start"
              >
                <ProductPreviewCard
                  item={item}
                  activeDelivery={activeDelivery}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Compact Popular Brands Strip */}
      {featuredBrands.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#737373]">
              Brands
            </h2>
            <Link
              to="/catalog?tag=offers"
              className="text-xs font-bold text-[#B98916] dark:text-[#E5B842]"
            >
              Pack Deals →
            </Link>
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {featuredBrands.map((brand) => (
              <Link
                key={brand.id}
                to={`/catalog?brand=${encodeURIComponent(brand.slug)}`}
                className="tap-spring flex shrink-0 items-center gap-1.5 rounded-xl border border-black/8 bg-white px-3 py-1.5 text-xs font-bold text-[#171717] hover:border-[#E5B842] dark:border-white/10 dark:bg-[#111827] dark:text-white"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#070A11] text-[9px] font-extrabold text-[#E5B842]">
                  {brand.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="whitespace-nowrap">{brand.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Sleek 1-Line Business Wholesale Banner (Replaces 500px Promo Wall) */}
      <Link
        to="/wholesale"
        className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5B842]/40 bg-[#FBF7EB] px-4 py-3 text-xs transition hover:border-[#E5B842] dark:bg-[#151821]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Building2 className="h-4 w-4 shrink-0 text-[#B48811] dark:text-[#E5B842]" />
          <span className="truncate font-bold text-[#171717] dark:text-white">
            Restaurant or shop? Unlock wholesale carton pricing
          </span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#070A11] px-3 py-1 text-[11px] font-extrabold text-[#E5B842]">
          Apply <ArrowRight className="h-3 w-3" />
        </span>
      </Link>
    </div>
  );
}
