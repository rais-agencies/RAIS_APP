import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Mic,
  MicOff,
  RefreshCw,
  Search,
  Snowflake,
  Tag,
  Truck,
} from "lucide-react";
import type {
  CategorySummary,
  PersonalizedStorefrontResponse,
  StorefrontHomeResponse,
} from "@rais/shared";
import { DeliveryChecker } from "../components/DeliveryChecker";
import { ProductPreviewCard } from "../components/ProductPreviewCard";
import { SkeletonBlock } from "../components/Skeletons";
import { WholesaleCta } from "../components/WholesaleCta";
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
      className="tap-spring group flex flex-col items-center text-center gap-1.5"
    >
      <div className="w-full aspect-square overflow-hidden rounded-2xl border border-black/6 bg-white p-1.5 shadow-2xs transition group-hover:border-[#E5B842] group-hover:shadow-sm dark:border-white/10 dark:bg-white">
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
          className="h-full w-full rounded-xl object-contain transition-transform duration-300 group-hover:scale-[1.06]"
        />
      </div>
      <span className="line-clamp-2 text-[10.5px] sm:text-xs font-bold leading-tight text-[#171717] dark:text-[#F8FAFC] group-hover:text-[#B98916] dark:group-hover:text-[#E5B842]">
        {category.name}
      </span>
    </Link>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const {
    activeDelivery,
    quickPincodes,
    checkingPin,
    pinError,
    checkPincode,
    setPinModalOpen,
  } = useDelivery();
  const { user, loadingAuth } = useAuth();
  const { language, addRecentSearch, recentlyViewedIds } = useThemeLanguage();

  const [storeData, setStoreData] = useState<StorefrontHomeResponse | null>(
    null,
  );
  const [personalized, setPersonalized] =
    useState<PersonalizedStorefrontResponse | null>(null);
  const [loadingHome, setLoadingHome] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [homeSearchDraft, setHomeSearchDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [expandedPromoId, setExpandedPromoId] = useState<string | null>(null);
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

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    const clean = homeSearchDraft.trim();
    if (!clean) {
      navigate("/catalog");
      return;
    }
    addRecentSearch(clean);
    navigate(`/search?q=${encodeURIComponent(clean)}`);
  };

  const handleHomeVoice = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        start: () => void;
        onresult:
          | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
          | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        start: () => void;
        onresult:
          | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
          | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      navigate("/assistant");
      return;
    }
    const rec = new SR();
    rec.lang =
      language === "te" ? "te-IN" : language === "hi" ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
      setListening(false);
      if (spoken) {
        addRecentSearch(spoken);
        navigate(`/search?q=${encodeURIComponent(spoken)}`);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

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
      ...storeData.newArrivals,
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
    return (featured.length > 0 ? featured : storeData.brands).slice(0, 12);
  }, [storeData]);

  const frozenEligible = activeDelivery ? activeDelivery.frozen.eligible : true;

  return (
    <div className="mx-auto max-w-7xl min-w-0 space-y-6 sm:space-y-9 px-3 sm:px-6 pt-3 sm:pt-6">
      {homeError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <span>{homeError}</span>
            <button
              type="button"
              onClick={() => void loadInitialData()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-rose-900 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>

          {isNativeApp() && (
            <div className="border-t border-rose-200/80 pt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-rose-800">
                  Check internet access or call RAIS support on{" "}
                  <a href="tel:9347453135" className="font-bold underline">
                    9347453135
                  </a>
                  .
                </span>
                <button
                  type="button"
                  onClick={() => setShowAdvancedEndpoint((v) => !v)}
                  className="shrink-0 font-semibold text-rose-900 underline"
                >
                  {showAdvancedEndpoint ? "Hide Settings" : "Server Settings"}
                </button>
              </div>

              {showAdvancedEndpoint && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="url"
                    value={nativeUrlDraft}
                    onChange={(e) => setNativeUrlDraft(e.target.value)}
                    placeholder="https://rais-agencies-api.rais-api.workers.dev"
                    className="flex-1 rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs text-[#171717]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setNativeApiBase(nativeUrlDraft);
                      window.location.reload();
                    }}
                    className="rounded-xl bg-[#070A11] px-3.5 py-2 font-bold text-[#E5B842]"
                  >
                    Save &amp; Retry
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Compact Editorial Hero Banner — Immediately Shoppable Above the Fold */}
      <section className="overflow-hidden rounded-2xl sm:rounded-3xl border border-black/8 bg-white shadow-xs dark:border-white/10 dark:bg-[#0D1322]">
        <div className="grid lg:grid-cols-12 lg:items-center">
          {/* Desktop Left Column */}
          <div className="hidden lg:block lg:col-span-6 p-7 xl:p-8 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5B842]/45 bg-[#FBF7EB] px-3 py-1 text-[11px] font-bold text-[#7D5E0D] dark:bg-[#E5B842]/15 dark:text-[#E5B842]">
              <MapPin className="h-3.5 w-3.5" />
              <span>
                Rayachoty Depot ·{" "}
                {frozenEligible
                  ? "Packaging + 50 km Frozen Eligible"
                  : "All-India Packaging Eligible"}
              </span>
            </div>

            <h1 className="font-display text-3xl xl:text-4xl font-bold tracking-tight leading-tight text-[#12141A] dark:text-white">
              Everything Your Food Business Needs.
            </h1>

            <p className="text-sm leading-relaxed text-[#52525B] dark:text-slate-300">
              Restaurant pizza boxes, containers &amp; wraps delivered across
              India alongside fresh frozen fries, momos, cheese &amp; snacks
              within 50 km of Rayachoty.
            </p>

            <form
              onSubmit={handleHeroSearch}
              className="flex items-center gap-2 rounded-2xl border border-black/10 bg-[#F7F7F5] px-3.5 py-2 focus-within:border-[#070A11] dark:border-white/15 dark:bg-white/[0.06]"
            >
              <Search className="h-4 w-4 text-[#737373] shrink-0" />
              <input
                type="text"
                value={homeSearchDraft}
                onChange={(e) => setHomeSearchDraft(e.target.value)}
                placeholder="Search French fries, pizza boxes, cheese, momos..."
                aria-label="Search RAIS products"
                className="min-w-0 flex-1 bg-transparent text-sm text-[#12141A] placeholder:text-[#737373] focus:outline-none dark:text-white dark:placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={handleHomeVoice}
                aria-label={listening ? "Listening..." : "Voice search"}
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition cursor-pointer ${
                  listening
                    ? "bg-rose-600 text-white animate-pulse"
                    : "text-[#52525B] hover:bg-black/5 dark:text-slate-300"
                }`}
              >
                {listening ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#070A11] px-4 py-1.5 text-xs font-extrabold text-[#E5B842] hover:bg-slate-900 cursor-pointer dark:bg-[#E5B842] dark:text-[#070A11]"
              >
                Search
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                to="/catalog?fulfilment=LOCAL_FROZEN"
                className="tap-spring inline-flex items-center gap-2 rounded-xl bg-[#070A11] px-4 py-2.5 text-xs font-extrabold text-[#38BDF8] hover:bg-slate-900"
              >
                <Snowflake className="h-3.5 w-3.5" />
                <span>Shop Frozen Foods</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/catalog?fulfilment=NATIONAL_PACKAGING"
                className="tap-spring inline-flex items-center gap-2 rounded-xl border border-[#E5B842]/55 bg-[#FBF7EB] px-4 py-2.5 text-xs font-extrabold text-[#7D5E0D] hover:bg-[#F5ECCF] dark:bg-[#E5B842]/15 dark:text-[#E5B842]"
              >
                <Truck className="h-3.5 w-3.5" />
                <span>Shop Packaging</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Visual Storefront Hero Poster (Compact on Mobile so Categories are visible right away!) */}
          <div className="relative h-44 sm:h-56 lg:col-span-6 lg:h-[340px] w-full overflow-hidden">
            <img
              src="/assets/editorial/hero-poster.webp"
              alt="RAIS Agencies packaging boxes, crispy fries, and frozen momos"
              width={900}
              height={600}
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070A11]/88 via-[#070A11]/25 to-transparent lg:bg-gradient-to-r lg:from-[#070A11]/20 lg:to-transparent" />

            {/* Mobile Pin Status Pill */}
            <button
              type="button"
              onClick={() => setPinModalOpen(true)}
              className="lg:hidden absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[10.5px] font-bold text-white backdrop-blur-sm cursor-pointer"
            >
              <MapPin className="h-3 w-3 text-[#E5B842]" />
              <span>{activeDelivery?.pincode ?? "516269"}</span>
            </button>

            {/* Mobile Bottom Banner Action Strip */}
            <div className="lg:hidden absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
              <div className="min-w-0 text-white">
                <p className="font-mono-tech text-[9.5px] font-bold uppercase tracking-wider text-[#E5B842]">
                  Rayachoty · Retail &amp; Wholesale
                </p>
                <h1 className="font-display text-[15px] sm:text-xl font-bold leading-tight">
                  Frozen &amp; Packaging Store
                </h1>
              </div>

              <div className="flex shrink-0 gap-1.5">
                <Link
                  to="/catalog?fulfilment=LOCAL_FROZEN"
                  className="tap-spring inline-flex items-center gap-1 rounded-full bg-[#38BDF8] px-2.5 py-1.5 text-[10.5px] font-extrabold text-[#070A11]"
                >
                  <Snowflake className="h-3 w-3" />
                  Frozen
                </Link>
                <Link
                  to="/catalog?fulfilment=NATIONAL_PACKAGING"
                  className="tap-spring inline-flex items-center gap-1 rounded-full bg-[#E5B842] px-2.5 py-1.5 text-[10.5px] font-extrabold text-[#070A11]"
                >
                  <Truck className="h-3 w-3" />
                  Boxes
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Shop by Category — ALL 15 Visual Category Tiles Visible Immediately */}
      <section aria-label="Shop by Category" className="space-y-5">
        {loadingHome && !storeData ? (
          <div className="space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <SkeletonBlock className="h-6 w-44 rounded-lg" />
                <SkeletonBlock className="h-4 w-16 rounded-md" />
              </div>
              <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 sm:gap-3.5">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <SkeletonBlock className="aspect-square rounded-2xl" />
                    <SkeletonBlock className="mx-auto h-3 w-3/4 rounded-md" />
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <SkeletonBlock className="h-6 w-52 rounded-lg" />
                <SkeletonBlock className="h-4 w-16 rounded-md" />
              </div>
              <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 sm:gap-3.5">
                {Array.from({ length: 7 }).map((_, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <SkeletonBlock className="aspect-square rounded-2xl" />
                    <SkeletonBlock className="mx-auto h-3 w-3/4 rounded-md" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {frozenCategories.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0284C7] dark:bg-sky-950/60 dark:text-[#38BDF8]">
                      <Snowflake className="h-3.5 w-3.5" />
                    </span>
                    <h2 className="font-display text-base sm:text-xl font-bold text-[#12141A] dark:text-white">
                      Frozen Foods &amp; Dairy
                    </h2>
                    <span className="hidden sm:inline-flex rounded-full bg-[#F0F9FF] px-2 py-0.5 text-[10.5px] font-bold text-[#0284C7] dark:bg-sky-950/50 dark:text-[#38BDF8]">
                      50 km Rayachoty
                    </span>
                  </div>
                  <Link
                    to="/catalog?fulfilment=LOCAL_FROZEN"
                    className="text-xs font-extrabold text-[#0284C7] hover:underline"
                  >
                    See All →
                  </Link>
                </div>

                <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 sm:gap-3.5">
                  {frozenCategories.map((cat) => (
                    <CategoryTile key={cat.id} category={cat} />
                  ))}
                </div>
              </div>
            )}

            {packagingCategories.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#FBF7EB] text-[#8F6B13] dark:bg-[#E5B842]/15 dark:text-[#E5B842]">
                      <Truck className="h-3.5 w-3.5" />
                    </span>
                    <h2 className="font-display text-base sm:text-xl font-bold text-[#12141A] dark:text-white">
                      Packaging, Sauces &amp; Supplies
                    </h2>
                    <span className="hidden sm:inline-flex rounded-full bg-[#FBF7EB] px-2 py-0.5 text-[10.5px] font-bold text-[#8F6B13] dark:bg-[#E5B842]/15 dark:text-[#E5B842]">
                      Pan-India Shipping
                    </span>
                  </div>
                  <Link
                    to="/catalog?fulfilment=NATIONAL_PACKAGING"
                    className="text-xs font-extrabold text-[#8F6B13] dark:text-[#E5B842] hover:underline"
                  >
                    See All →
                  </Link>
                </div>

                <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 sm:gap-3.5">
                  {packagingCategories.map((cat) => (
                    <CategoryTile key={cat.id} category={cat} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Best Sellers Shoppable Grid */}
      {storeData && storeData.bestSellers.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-2xl font-bold text-[#12141A] dark:text-white">
                Best Sellers
              </h2>
              <p className="text-xs text-[#737373] dark:text-slate-400">
                Top-moving fries, mozzarella, momos, boxes &amp; sauces
              </p>
            </div>
            <Link
              to="/catalog?tag=best_seller"
              className="shrink-0 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#12141A] hover:border-[#070A11] dark:border-white/15 dark:bg-white/5 dark:text-white"
            >
              View All →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {storeData.bestSellers.slice(0, 8).map((item, idx) => (
              <ProductPreviewCard
                key={item.id}
                item={item}
                activeDelivery={activeDelivery}
                eager={idx < 4}
              />
            ))}
          </div>
        </section>
      )}

      {/* Personalized Restock Shelf (Placed below Best Sellers so async load never causes above-fold CLS) */}
      {(personalized?.frequentlyPurchased.length ||
        continueShoppingItems.length) ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="inline-flex items-center gap-2 font-display text-base sm:text-xl font-bold text-[#12141A] dark:text-white">
              <Clock className="h-4 w-4 text-[#B98916] dark:text-[#E5B842]" />
              {personalized && personalized.frequentlyPurchased.length > 0
                ? "Quick Restock & Previous Buys"
                : "Continue Shopping"}
            </h2>
            <Link
              to="/catalog"
              className="shrink-0 text-xs font-extrabold text-[#12141A] hover:text-[#B98916] dark:text-[#E5B842]"
            >
              View All →
            </Link>
          </div>
          <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-1">
            {(personalized?.frequentlyPurchased.length
              ? personalized.frequentlyPurchased
              : continueShoppingItems
            )
              .slice(0, 6)
              .map((item) => (
                <div
                  key={item.id}
                  className="w-[168px] sm:w-[216px] shrink-0 snap-start"
                >
                  <ProductPreviewCard
                    item={item}
                    activeDelivery={activeDelivery}
                  />
                </div>
              ))}
          </div>
        </section>
      ) : null}

      {/* Split Frozen vs Packaging Merchandising Shelves — Cohesive Daylight + Dark */}
      {storeData && (
        <div className="grid gap-5 lg:grid-cols-2 min-w-0">
          <section
            id="frozen-section"
            className="scroll-mt-24 min-w-0 overflow-hidden rounded-2xl sm:rounded-3xl border border-[#38BDF8]/30 bg-[#F4FAFE] dark:bg-[#0B1726] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0284C7] dark:text-[#38BDF8]">
                  <Snowflake className="h-3.5 w-3.5" />
                  50 km Rayachoty Cold-Chain
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#12141A] dark:text-white">
                  Frozen Food Essentials
                </h2>
              </div>
              <Link
                to="/catalog?fulfilment=LOCAL_FROZEN"
                className="shrink-0 text-xs font-extrabold text-[#0284C7] dark:text-[#38BDF8] hover:underline"
              >
                All Frozen →
              </Link>
            </div>
            <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1">
              {storeData.frozenPreviews.map((item) => (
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

          <section
            id="packaging-section"
            className="scroll-mt-24 min-w-0 overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E5B842]/35 bg-[#FBF8F0] dark:bg-[#131722] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#8F6B13] dark:text-[#E5B842]">
                  <Truck className="h-3.5 w-3.5" />
                  Pan-India Dispatch
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#12141A] dark:text-white">
                  Restaurant Packaging &amp; Boxes
                </h2>
              </div>
              <Link
                to="/catalog?fulfilment=NATIONAL_PACKAGING"
                className="shrink-0 text-xs font-extrabold text-[#8F6B13] dark:text-[#E5B842] hover:underline"
              >
                All Packaging →
              </Link>
            </div>
            <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1">
              {storeData.packagingPreviews.map((item) => (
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
        </div>
      )}

      {/* Special Offers & Bulk Savings Shelf */}
      {storeData && storeData.specialOffers.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#12141A] dark:text-white">
              Special Offers &amp; Pack Deals
            </h2>
            <Link
              to="/catalog?tag=offers"
              className="text-xs font-extrabold text-[#B98916] dark:text-[#E5B842] hover:underline"
            >
              All Deals →
            </Link>
          </div>
          <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible">
            {storeData.specialOffers.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="w-[168px] sm:w-auto shrink-0 snap-start"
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

      {/* Active Campaigns */}
      {personalized && personalized.promotions.length > 0 && (
        <section aria-label="Store Offers & Promotions" className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#9A7110]">
              <Tag className="h-3.5 w-3.5" />
              Active Offers
            </div>
            <Link
              to="/catalog?tag=offers"
              className="text-xs font-extrabold text-[#171717] hover:text-[#B98916] dark:text-[#E5B842]"
            >
              Shop Deals →
            </Link>
          </div>
          <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible">
            {personalized.promotions.slice(0, 3).map((promo) => {
              const termsOpen = expandedPromoId === promo.id;
              return (
                <article
                  key={promo.id}
                  className="flex w-[84%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-black/8 bg-white p-4 sm:w-auto sm:p-5 shadow-xs space-y-3 dark:border-white/10 dark:bg-[#111827]"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#070A11] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#E5B842]">
                        {promo.badgeText}
                      </span>
                      {promo.endsAt && (
                        <span className="text-[10px] font-semibold text-[#737373] dark:text-slate-400">
                          Till{" "}
                          {new Date(promo.endsAt).toLocaleDateString("en-IN")}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-base font-extrabold text-[#171717] dark:text-white">
                      {promo.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#737373] dark:text-slate-400 line-clamp-2">
                      {promo.subtitle}
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-black/5 dark:border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={promo.targetUrl}
                        className="inline-flex items-center gap-1 rounded-full bg-[#070A11] px-3.5 py-1.5 text-xs font-extrabold text-[#E5B842] hover:bg-slate-900 dark:bg-[#E5B842] dark:text-[#070A11]"
                      >
                        <span>{promo.ctaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPromoId(termsOpen ? null : promo.id)
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#737373] hover:text-[#171717] dark:text-slate-400 cursor-pointer"
                      >
                        <span>Terms</span>
                        {termsOpen ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                    {termsOpen && (
                      <p className="rounded-xl bg-[#F7F7F5] dark:bg-white/5 p-2.5 text-[11px] text-[#737373] dark:text-slate-300">
                        {promo.termsText}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Shop by Popular Brands */}
      {featuredBrands.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base sm:text-xl font-bold text-[#12141A] dark:text-white">
              Popular Food &amp; Packaging Brands
            </h2>
            <Link
              to="/catalog"
              className="text-xs font-extrabold text-[#171717] hover:text-[#B98916] dark:text-[#E5B842]"
            >
              All Brands →
            </Link>
          </div>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {featuredBrands.map((brand) => (
              <Link
                key={brand.id}
                to={`/catalog?brand=${encodeURIComponent(brand.slug)}`}
                className="tap-spring flex shrink-0 items-center gap-2 rounded-xl border border-black/8 bg-white px-3.5 py-2 hover:border-[#E5B842] transition dark:border-white/10 dark:bg-[#111827]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#070A11] text-[10px] font-extrabold text-[#E5B842]">
                  {brand.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="whitespace-nowrap text-xs font-bold text-[#171717] dark:text-white">
                  {brand.name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Delivery Availability Checker & Wholesale Account Registration */}
      <section className="cv-auto">
        <DeliveryChecker
          result={activeDelivery}
          quickPincodes={quickPincodes}
          isChecking={checkingPin}
          error={pinError}
          onCheckPincode={checkPincode}
        />
      </section>

      <WholesaleCta />
    </div>
  );
}
