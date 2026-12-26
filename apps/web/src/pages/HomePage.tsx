import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  Building2,
  ChevronRight,
  Clock,
  Flame,
  Grid2x2,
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
import { triggerHapticTap } from "../lib/haptics";

const MODE_SPRING = { type: "spring", stiffness: 460, damping: 34 } as const;

interface PromoBannerSlide {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  to: string;
  image: string;
  gradientClass: string;
  pillClass: string;
}

const MODE_PROMO_BANNERS: Record<"frozen" | "packaging", PromoBannerSlide[]> = {
  frozen: [
    {
      id: "frz-fries",
      tag: "Best Sellers",
      title: "Crispy Fries & Kitchen Starters",
      subtitle: "Amul, McCain & Hup Hup 2.5 kg foodservice bags",
      ctaLabel: "Shop Fries",
      to: "/categories/french-fries",
      image: "/assets/products/amul_french_fries_9mm_studio.webp",
      gradientClass: "from-[#0A192F] via-[#102642] to-[#0C1F38]",
      pillClass: "bg-[#38BDF8] text-[#070A11]",
    },
    {
      id: "frz-momos",
      tag: "50 km Cold Chain",
      title: "Steamed & Crispy Cafe Momos",
      subtitle: "Chicken, paneer & veg packs stored at -18°C",
      ctaLabel: "Shop Momos",
      to: "/categories/frozen-momos",
      image: "/assets/products/triken_chicken_momos_pack.jpg",
      gradientClass: "from-[#0E172A] via-[#1A2844] to-[#0A1322]",
      pillClass: "bg-white text-[#070A11]",
    },
    {
      id: "frz-dairy",
      tag: "Dairy & Bites",
      title: "Cheese, Nuggets & Potato Shots",
      subtitle: "Milky Mist mozzarella, ITC Master Chef & Veg bites",
      ctaLabel: "Shop Dairy",
      to: "/categories/cheese-dairy-products",
      image: "/assets/products/milky_mist_cheese_slices_hd.jpg",
      gradientClass: "from-[#111827] via-[#1E293B] to-[#0F172A]",
      pillClass: "bg-[#E5B842] text-[#070A11]",
    },
  ],
  packaging: [
    {
      id: "pkg-boxes",
      tag: "Pan-India Courier",
      title: "Pizza, Burger & Cloud-Kitchen Boxes",
      subtitle: "Printed & kraft corrugated packs with carton slabs",
      ctaLabel: "Shop Boxes",
      to: "/categories/pizza-boxes-liners",
      image: "/assets/products/kraft_pizza_box.jpg",
      gradientClass: "from-[#070A11] via-[#1C1810] to-[#111319]",
      pillClass: "bg-[#E5B842] text-[#070A11]",
    },
    {
      id: "pkg-sauces",
      tag: "Bulk Pantry",
      title: "Sauces, Dips & Tomato Ketchups",
      subtitle: "Del Monte & Foodrite 1 kg – 5 kg trade packs",
      ctaLabel: "Shop Sauces",
      to: "/categories/tomato-ketchup-sauces",
      image: "/assets/products/delmonte-pizza-pasta-sauce.jpg",
      gradientClass: "from-[#18130E] via-[#2A1F14] to-[#110D0A]",
      pillClass: "bg-white text-[#070A11]",
    },
    {
      id: "pkg-cups",
      tag: "Takeaway Essentials",
      title: "Meal Containers, Cups & Syrups",
      subtitle: "Hinged 750ml packs, ripple cups & Manama crushes",
      ctaLabel: "Shop Supplies",
      to: "/categories/containers-cups-tissues",
      image: "/assets/products/cat_containers_cups_studio.jpg",
      gradientClass: "from-[#0B1220] via-[#162033] to-[#0D1424]",
      pillClass: "bg-[#E5B842] text-[#070A11]",
    },
  ],
};

function CategoryTile({ category }: { category: CategorySummary }) {
  const isFrozen = category.fulfilmentType === "LOCAL_FROZEN";
  const fallbackImg = isFrozen
    ? "/assets/placeholders/frozen-coldchain-view.svg"
    : "/assets/placeholders/packaging-spec-view.svg";
  const [imgSrc, setImgSrc] = useState(category.imageUrl || fallbackImg);

  useEffect(() => {
    setImgSrc(category.imageUrl || fallbackImg);
  }, [category.imageUrl, fallbackImg]);

  return (
    <Link
      to={`/categories/${category.slug}`}
      className="tap-spring group flex flex-col items-center text-center gap-1.5"
    >
      <div
        className={`w-full aspect-[1.06/1] overflow-hidden rounded-2xl p-1.5 sm:p-2 transition-all duration-200 ${
          isFrozen
            ? "bg-[#E6F4FA] group-hover:bg-[#D9EEF8] group-hover:ring-1 group-hover:ring-[#38BDF8]/60 dark:bg-[#0F2438] dark:group-hover:bg-[#14304A]"
            : "bg-[#F6EFE0] group-hover:bg-[#EFE3CA] group-hover:ring-1 group-hover:ring-[#E5B842]/70 dark:bg-[#231F16] dark:group-hover:bg-[#2D271B]"
        }`}
      >
        <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl bg-white/95 p-1 shadow-2xs">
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
            className="h-full w-full rounded-lg object-contain transition-transform duration-300 group-hover:scale-[1.07]"
          />
        </div>
      </div>
      <span className="line-clamp-2 h-[28px] sm:h-[32px] overflow-hidden px-0.5 text-[11px] sm:text-xs font-semibold leading-[14px] sm:leading-[16px] text-[#171717] dark:text-[#F8FAFC] group-hover:text-[#070A11] dark:group-hover:text-[#E5B842]">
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
  const [storeMode, setStoreMode] = useState<"frozen" | "packaging">(() =>
    activeDelivery?.frozen.eligible === false ? "packaging" : "frozen",
  );
  const [hasManualMode, setHasManualMode] = useState(false);
  const [showAllCats, setShowAllCats] = useState(false);
  const [nativeUrlDraft, setNativeUrlDraft] = useState(() =>
    getConfiguredApiBase(),
  );
  const [showAdvancedEndpoint, setShowAdvancedEndpoint] = useState(false);

  const frozenEligible = activeDelivery ? activeDelivery.frozen.eligible : true;

  useEffect(() => {
    if (!hasManualMode && activeDelivery) {
      setStoreMode(activeDelivery.frozen.eligible ? "frozen" : "packaging");
    }
  }, [activeDelivery, hasManualMode]);

  const handleSelectStoreMode = (nextMode: "frozen" | "packaging") => {
    if (nextMode === storeMode) return;
    triggerHapticTap("light");
    setHasManualMode(true);
    setStoreMode(nextMode);
  };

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

  const activePromoSlides = MODE_PROMO_BANNERS[storeMode];

  const sortByActiveMode = <T extends { fulfilmentType: string }>(list: T[]) => {
    const activeFulfilment =
      storeMode === "frozen" ? "LOCAL_FROZEN" : "NATIONAL_PACKAGING";
    return [
      ...list.filter((i) => i.fulfilmentType === activeFulfilment),
      ...list.filter((i) => i.fulfilmentType !== activeFulfilment),
    ];
  };

  const merchandising = storeData?.merchandising;
  const showDealOfTheDay = merchandising?.showDealOfTheDay ?? true;
  const dealOfDayTitle = merchandising?.dealOfDayTitle || "Deal of the Day";
  const dealOfDaySubtitle =
    merchandising?.dealOfDaySubtitle ||
    "Special trade & kitchen pack offers on fast-moving SKUs";
  const dealOfDayBadge = merchandising?.dealOfDayBadge || "DEAL OF THE DAY";
  const dealOfDayValidUntil = merchandising?.dealOfDayValidUntil ?? null;
  const orderedDealItems = sortByActiveMode(storeData?.dealOfTheDay ?? []).slice(
    0,
    8,
  );

  const showBestSellers = merchandising?.showBestSellers ?? true;
  const bestSellersTitle = merchandising?.bestSellersTitle || "Best Sellers";
  const orderedBestSellers = sortByActiveMode(storeData?.bestSellers ?? []).slice(
    0,
    8,
  );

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

      {/* Smooth Hyperpure-Inspired Mode Header + Spring Switcher + Promo Carousel */}
      <section className="space-y-3">
        {/* Live Delivery Promise Header (Mobile) */}
        <div className="flex lg:hidden flex-wrap items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => setPinModalOpen(true)}
            className="inline-flex min-w-0 items-center gap-1.5 text-left text-xs font-bold text-[#12141A] dark:text-white cursor-pointer"
          >
            {storeMode === "frozen" ? (
              <Snowflake className="h-3.5 w-3.5 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
            ) : (
              <Truck className="h-3.5 w-3.5 shrink-0 text-[#B98916] dark:text-[#E5B842]" />
            )}
            <span className="truncate">
              {storeMode === "frozen"
                ? frozenEligible
                  ? `Frozen cold-chain · 50 km (${activeDelivery?.location?.city || activeDelivery?.pincode || "516269"})`
                  : `50 km zone only — ${activeDelivery?.pincode ?? ""} outside radius`
                : `Pan-India packaging courier · PIN ${activeDelivery?.pincode ?? "516269"}`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPinModalOpen(true)}
            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-extrabold text-[#B98916] dark:text-[#E5B842] cursor-pointer"
          >
            <MapPin className="h-3 w-3" />
            <span>Change PIN</span>
          </button>
        </div>

        {/* Spring-Gliding Dual Mode Pill Switcher (Frozen Foods <-> Packaging) */}
        <div
          role="tablist"
          aria-label="Store fulfilment mode"
          className="mx-auto grid w-full max-w-xl grid-cols-2 rounded-full border border-black/10 bg-white p-1 shadow-xs dark:border-white/12 dark:bg-[#111827]"
        >
          {(
            [
              {
                id: "frozen" as const,
                title: "Frozen Foods",
                subtitle: frozenEligible ? "50 km cold-chain" : "Within 50 km zone",
                icon: Snowflake,
                activeIconClass: "text-[#38BDF8] dark:text-[#070A11]",
              },
              {
                id: "packaging" as const,
                title: "Packaging",
                subtitle: "Pan-India shipping",
                icon: Truck,
                activeIconClass: "text-[#E5B842] dark:text-[#070A11]",
              },
            ] as const
          ).map((mode) => {
            const isActive = storeMode === mode.id;
            const Icon = mode.icon;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectStoreMode(mode.id)}
                className={`relative flex flex-col items-center justify-center rounded-full px-3 py-1.5 transition-colors duration-200 cursor-pointer ${
                  isActive
                    ? "text-white dark:text-[#070A11]"
                    : "text-[#52525B] hover:text-[#070A11] dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="rais-store-mode-pill"
                    transition={MODE_SPRING}
                    className="absolute inset-0 rounded-full bg-[#070A11] shadow-sm dark:bg-[#E5B842]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-extrabold leading-tight">
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive
                        ? mode.activeIconClass
                        : "text-[#737373] dark:text-slate-400"
                    }`}
                  />
                  <span>{mode.title}</span>
                </span>
                <span
                  className={`relative z-10 text-[10px] font-medium leading-tight ${
                    isActive
                      ? "text-slate-200 dark:text-[#070A11]/80"
                      : "text-[#737373] dark:text-slate-400"
                  }`}
                >
                  {mode.subtitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mode-Driven Center-Peek Promo Carousel (Mobile Swipe, Desktop 3-Col Grid) */}
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={storeMode}
            initial={{ opacity: 0.25, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0.25, y: -4 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible"
          >
            {activePromoSlides.map((slide, idx) => (
              <Link
                key={slide.id}
                to={slide.to}
                className={`tap-spring group relative flex h-[138px] sm:h-[152px] w-[85%] sm:w-[320px] lg:w-auto shrink-0 snap-center items-center justify-between gap-2.5 overflow-hidden rounded-2xl bg-gradient-to-br ${slide.gradientClass} px-4 py-3.5 text-white shadow-sm ring-1 ring-white/10`}
              >
                <div className="min-w-0 flex-1 space-y-1.5 z-10">
                  <span className="inline-block rounded-full bg-white/12 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-slate-200">
                    {slide.tag}
                  </span>
                  <h2 className="font-display line-clamp-2 text-[15px] sm:text-base font-extrabold leading-tight text-white">
                    {slide.title}
                  </h2>
                  <p className="line-clamp-2 text-[11px] leading-snug text-slate-300">
                    {slide.subtitle}
                  </p>
                  <span
                    className={`mt-1 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold shadow-xs transition group-hover:translate-x-0.5 ${slide.pillClass}`}
                  >
                    <span>{slide.ctaLabel}</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>

                <div className="relative h-24 w-24 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-xl bg-white p-1.5 shadow-md">
                  <img
                    src={slide.image}
                    alt={slide.title}
                    width={120}
                    height={120}
                    fetchPriority={idx === 0 ? "high" : "auto"}
                    decoding="async"
                    className="h-full w-full rounded-lg object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              </Link>
            ))}
          </motion.div>
        </AnimatePresence>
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

      {/* Shop by Category — Crisp Soft-Tinted Visual Grid + Quick Mode Focus */}
      <section aria-label="Shop by category" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-display text-base sm:text-xl font-extrabold tracking-tight text-[#12141A] dark:text-white truncate">
              Shop by category
            </h1>
            <button
              type="button"
              onClick={() => {
                triggerHapticTap("light");
                setShowAllCats((v) => !v);
              }}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold transition cursor-pointer ${
                showAllCats
                  ? "bg-[#070A11] text-[#E5B842] dark:bg-[#E5B842] dark:text-[#070A11]"
                  : "border border-black/10 bg-white text-[#52525B] hover:border-[#070A11] dark:border-white/15 dark:bg-[#111827] dark:text-slate-300"
              }`}
            >
              <Grid2x2 className="h-3 w-3" />
              <span>
                {showAllCats
                  ? "Focused View"
                  : `All (${frozenCategories.length + packagingCategories.length})`}
              </span>
            </button>
          </div>
          <Link
            to={
              storeMode === "frozen"
                ? "/catalog?fulfilment=LOCAL_FROZEN"
                : "/catalog?fulfilment=NATIONAL_PACKAGING"
            }
            className="shrink-0 text-xs font-extrabold text-[#070A11] dark:text-[#E5B842] hover:underline"
          >
            Full Catalog →
          </Link>
        </div>

        {loadingHome && !storeData ? (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 lg:grid-cols-7 sm:gap-3.5">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="space-y-1.5">
                  <SkeletonBlock className="aspect-[1.06/1] rounded-2xl" />
                  <SkeletonBlock className="mx-auto h-7 w-3/4 rounded-md" />
                </div>
              ))}
            </div>
            <SkeletonBlock className="h-10 w-full rounded-xl" />
          </div>
        ) : (
          <AnimatePresence initial={false} mode="wait">
            <motion.div
              key={`${storeMode}-${showAllCats ? "all" : "focus"}`}
              initial={{ opacity: 0.25, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0.25, y: -4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="space-y-4"
            >
              {(showAllCats || storeMode === "frozen") &&
                frozenCategories.length > 0 && (
                  <div className="space-y-2">
                    {showAllCats && (
                      <div className="flex items-center justify-between">
                        <h2 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284C7] dark:text-[#38BDF8]">
                          <Snowflake className="h-3.5 w-3.5" />
                          Frozen &amp; Dairy (50 km)
                        </h2>
                        <Link
                          to="/catalog?fulfilment=LOCAL_FROZEN"
                          className="text-[11px] font-bold text-[#737373] hover:text-[#0284C7]"
                        >
                          All →
                        </Link>
                      </div>
                    )}
                    <div className="grid grid-cols-4 gap-x-2.5 gap-y-3 sm:grid-cols-6 lg:grid-cols-7 sm:gap-x-3.5 sm:gap-y-4">
                      {frozenCategories.map((cat) => (
                        <CategoryTile key={cat.id} category={cat} />
                      ))}
                    </div>
                  </div>
                )}

              {(showAllCats || storeMode === "packaging") &&
                packagingCategories.length > 0 && (
                  <div className="space-y-2">
                    {showAllCats && (
                      <div className="flex items-center justify-between">
                        <h2 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#8F6B13] dark:text-[#E5B842]">
                          <Truck className="h-3.5 w-3.5" />
                          Packaging &amp; Supplies (All-India)
                        </h2>
                        <Link
                          to="/catalog?fulfilment=NATIONAL_PACKAGING"
                          className="text-[11px] font-bold text-[#737373] hover:text-[#8F6B13]"
                        >
                          All →
                        </Link>
                      </div>
                    )}
                    <div className="grid grid-cols-4 gap-x-2.5 gap-y-3 sm:grid-cols-6 lg:grid-cols-7 sm:gap-x-3.5 sm:gap-y-4">
                      {packagingCategories.map((cat) => (
                        <CategoryTile key={cat.id} category={cat} />
                      ))}
                    </div>
                  </div>
                )}

              {!showAllCats && (
                <button
                  type="button"
                  onClick={() =>
                    handleSelectStoreMode(
                      storeMode === "frozen" ? "packaging" : "frozen",
                    )
                  }
                  className="tap-spring flex w-full items-center justify-between gap-2 rounded-xl border border-black/8 bg-white px-3.5 py-2.5 text-left text-xs shadow-2xs transition hover:border-[#E5B842] dark:border-white/10 dark:bg-[#111827] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 font-semibold text-[#171717] dark:text-slate-200 min-w-0">
                    {storeMode === "frozen" ? (
                      <>
                        <Truck className="h-3.5 w-3.5 shrink-0 text-[#B98916] dark:text-[#E5B842]" />
                        <span className="truncate">
                          Need boxes, cups, sauces or syrups across India?
                        </span>
                      </>
                    ) : (
                      <>
                        <Snowflake className="h-3.5 w-3.5 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
                        <span className="truncate">
                          Need fries, momos, nuggets or cheese within 50 km?
                        </span>
                      </>
                    )}
                  </span>
                  <span className="shrink-0 font-extrabold text-[#070A11] dark:text-[#E5B842]">
                    {storeMode === "frozen"
                      ? `Switch to Packaging (${packagingCategories.length}) →`
                      : `Switch to Frozen (${frozenCategories.length}) →`}
                  </span>
                </button>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </section>

      {/* 1. Deal of the Day + Best Sellers (Admin-Toggleable Sections) */}
      {loadingHome && !storeData ? (
        <div className="space-y-6">
          <SkeletonBlock className="h-[360px] rounded-2xl" />
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <SkeletonBlock className="h-6 w-48 rounded-md" />
              <SkeletonBlock className="h-4 w-16 rounded-md" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <SkeletonBlock key={idx} className="h-[310px] sm:h-[345px] rounded-2xl" />
              ))}
            </div>
          </section>
          <div className="grid gap-4 lg:grid-cols-2">
            <SkeletonBlock className="h-[340px] rounded-2xl" />
            <SkeletonBlock className="h-[340px] rounded-2xl" />
          </div>
        </div>
      ) : (
        <>
          {/* Section A: Deal of the Day */}
          {storeData && showDealOfTheDay && orderedDealItems.length > 0 && (
            <section
              aria-label="Deal of the Day"
              className="overflow-hidden rounded-2xl border border-[#E5B842]/45 bg-[#070A11] p-3.5 sm:p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E5B842] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#070A11]">
                      <Flame className="h-3 w-3 shrink-0" />
                      {dealOfDayBadge}
                    </span>
                    {dealOfDayValidUntil && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200">
                        <Clock className="h-3 w-3 text-[#38BDF8]" />
                        {dealOfDayValidUntil}
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-base sm:text-xl font-extrabold text-white">
                    {dealOfDayTitle}
                  </h2>
                  {dealOfDaySubtitle && (
                    <p className="text-[11px] sm:text-xs text-slate-300 line-clamp-1">
                      {dealOfDaySubtitle}
                    </p>
                  )}
                </div>

                <Link
                  to="/catalog?tag=deal_of_day"
                  className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-extrabold text-[#E5B842] hover:bg-white/15 transition"
                >
                  <span>All Deals</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible">
                {orderedDealItems.map((item, idx) => (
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

          {/* Section B: Best Sellers */}
          {storeData && showBestSellers && orderedBestSellers.length > 0 && (
            <section aria-label="Best Sellers" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Award className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-[#B98916] dark:text-[#E5B842]" />
                  <h2 className="font-display text-base sm:text-xl font-bold text-[#12141A] dark:text-white truncate">
                    {bestSellersTitle}
                  </h2>
                  <span
                    className={`hidden sm:inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      storeMode === "frozen"
                        ? "bg-[#E6F4FA] text-[#0284C7] dark:bg-sky-500/15 dark:text-[#38BDF8]"
                        : "bg-[#F6EFE0] text-[#8F6B13] dark:bg-amber-500/15 dark:text-[#E5B842]"
                    }`}
                  >
                    {storeMode === "frozen"
                      ? "Frozen First"
                      : "Packaging First"}
                  </span>
                </div>
                <Link
                  to={`/catalog?tag=best_seller&fulfilment=${storeMode === "frozen" ? "LOCAL_FROZEN" : "NATIONAL_PACKAGING"}`}
                  className="shrink-0 text-xs font-extrabold text-[#12141A] hover:text-[#B98916] dark:text-[#E5B842]"
                >
                  View All →
                </Link>
              </div>
              <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible">
                {orderedBestSellers.map((item, idx) => (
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
        </>
      )}

      {/* Mode-Prioritized Previews (Frozen First or Packaging First) */}
      {storeData && (
        <div className="grid gap-4 lg:grid-cols-2 min-w-0">
          {storeMode === "frozen" ? (
            <>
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
                  {storeData.frozenPreviews.slice(0, 6).map((item) => (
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
                  {storeData.packagingPreviews.slice(0, 6).map((item) => (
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
            </>
          ) : (
            <>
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
                  {storeData.packagingPreviews.slice(0, 6).map((item) => (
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
                  {storeData.frozenPreviews.slice(0, 6).map((item) => (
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
            </>
          )}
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
