import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Link, useNavigate } from "react-router";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Box,
  ChevronDown,
  ChevronUp,
  Clock,
  Globe,
  Image as ImageIcon,
  MapPin,
  Mic,
  MicOff,
  RefreshCw,
  Snowflake,
  Sparkles,
  Tag,
  Truck,
} from "lucide-react";
import type {
  PersonalizedStorefrontResponse,
  StorefrontHomeResponse,
} from "@rais/shared";
import { CategoryCard } from "../components/CategoryCard";
import { DeliveryChecker } from "../components/DeliveryChecker";
import { KitchenKitArchitect } from "../components/KitchenKitArchitect";
import { ProductPreviewCard } from "../components/ProductPreviewCard";
import { SpatialProductCoverflow } from "../components/SpatialProductCoverflow";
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
import { triggerHapticTap } from "../lib/haptics";

const NexusThreeCanvas = lazy(() =>
  import("../components/three/NexusThreeCanvas").then((m) => ({
    default: m.NexusThreeCanvas,
  })),
);

type HighlightTab = "best_sellers" | "offers" | "new_arrivals";
type HeroStageMode = "box3d" | "radar3d" | "studio";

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
  const { t, language, addRecentSearch, recentlyViewedIds } = useThemeLanguage();

  const [storeData, setStoreData] = useState<StorefrontHomeResponse | null>(
    null,
  );
  const [personalized, setPersonalized] =
    useState<PersonalizedStorefrontResponse | null>(null);
  const [loadingHome, setLoadingHome] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [highlightTab, setHighlightTab] =
    useState<HighlightTab>("best_sellers");
  const [heroStage, setHeroStage] = useState<HeroStageMode>("box3d");
  const [boxLidOpen, setBoxLidOpen] = useState(false);
  const [mountWebglHero, setMountWebglHero] = useState(false);
  const [homeSearchDraft, setHomeSearchDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [expandedPromoId, setExpandedPromoId] = useState<string | null>(null);
  const [showAllDepts, setShowAllDepts] = useState(false);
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
    } catch (error) {
      setHomeError(
        error instanceof Error
          ? error.message
          : "Could not connect to the RAIS Store server",
      );
    } finally {
      setLoadingHome(false);
    }
  }, []);

  useEffect(() => {
    if (loadingAuth) return;
    void loadInitialData();
  }, [loadInitialData, loadingAuth, user?.wholesaleApproved]);

  useEffect(() => {
    if (mountWebglHero) return;
    if (heroStage !== "box3d" || boxLidOpen) {
      setMountWebglHero(true);
      return;
    }
    const enable = () => setMountWebglHero(true);
    window.addEventListener("pointerdown", enable, { once: true, passive: true });
    window.addEventListener("touchstart", enable, { once: true, passive: true });
    window.addEventListener("wheel", enable, { once: true, passive: true });
    window.addEventListener("scroll", enable, { once: true, passive: true });
    window.addEventListener("keydown", enable, { once: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", enable);
      window.removeEventListener("touchstart", enable);
      window.removeEventListener("wheel", enable);
      window.removeEventListener("scroll", enable);
      window.removeEventListener("keydown", enable);
    };
  }, [mountWebglHero, heroStage, boxLidOpen]);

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
  }, [loadingAuth, user?.wholesaleApproved, user?.id, activeDelivery?.pincode]);

  const handleHomeSearchSubmit = (e: FormEvent) => {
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
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        start: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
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
    rec.lang = language === "te" ? "te-IN" : language === "hi" ? "hi-IN" : "en-IN";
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

  const highlightItems = useMemo(() => {
    if (!storeData) return [];
    if (highlightTab === "best_sellers") return storeData.bestSellers;
    if (highlightTab === "new_arrivals") return storeData.newArrivals;
    return storeData.specialOffers;
  }, [storeData, highlightTab]);

  const featuredBrands = useMemo(() => {
    if (!storeData) return [];
    const featured = storeData.brands.filter((b) => b.isFeatured);
    return (featured.length > 0 ? featured : storeData.brands).slice(0, 12);
  }, [storeData]);

  const frozenEligible = activeDelivery ? activeDelivery.frozen.eligible : true;

  return (
    <div>
      {/* 2050 Interactive Spatial Hero + Live 3D WebGL Lab + Neural Search */}
      <section className="nexus-dot-grid relative overflow-hidden bg-[#05070C] text-white border-b border-white/[0.08]">
        {/* Animated Ambient Dual-Zone Aurora */}
        <div
          aria-hidden="true"
          className="animate-nexus-aurora pointer-events-none absolute -left-28 top-4 h-80 w-80 rounded-full bg-[#E5B842]/18 blur-[95px]"
        />
        <div
          aria-hidden="true"
          className="animate-nexus-aurora pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-[#38BDF8]/18 blur-[95px]"
        />

        <div className="relative mx-auto max-w-7xl min-w-0 px-3.5 pt-3 pb-6 sm:px-6 sm:pt-8 sm:pb-10">
          <div className="grid gap-5 lg:grid-cols-12 lg:items-center lg:gap-10">
            {/* Interactive 3D Viewport Stage (Live WebGL Box Lab / Cold-Chain Radar / Studio Photo) */}
            <div className="min-w-0 lg:col-span-6 lg:order-2">
              <div className="relative h-60 sm:h-76 lg:h-[420px] w-full overflow-hidden rounded-[26px] border border-white/[0.14] bg-gradient-to-b from-[#0C1322] via-[#080D18] to-[#05070C] shadow-[0_28px_70px_-15px_rgba(0,0,0,0.9)]">
                {/* Corner Reticles */}
                <div className="pointer-events-none absolute inset-3 rounded-[18px] border border-white/[0.06]" />

                {/* Top Interactive 3D Mode Pill Switcher */}
                <div className="absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-1.5">
                  <div className="inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-[#05070C]/85 p-0.5 backdrop-blur-xl">
                    {(
                      [
                        { key: "box3d", label: "3D Box", icon: Box },
                        { key: "radar3d", label: "Globe", icon: Globe },
                        { key: "studio", label: "Photo", icon: ImageIcon },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      const active = heroStage === m.key;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => {
                            triggerHapticTap("light");
                            setMountWebglHero(true);
                            setHeroStage(m.key);
                          }}
                          className={`relative inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold transition cursor-pointer ${
                            active
                              ? "text-[#05070C] keep-dark-ink"
                              : "text-slate-300 hover:text-white"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="hero-3d-tab"
                              transition={{ type: "spring", stiffness: 450, damping: 32 }}
                              className="absolute inset-0 rounded-full bg-[#E5B842]"
                            />
                          )}
                          <Icon className={`relative z-10 h-3 w-3 ${active ? "keep-dark-ink" : ""}`} />
                          <span className="relative z-10">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <span
                    className={`font-mono-tech inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[9.5px] font-bold backdrop-blur-xl ${
                      frozenEligible
                        ? "border-[#38BDF8]/40 bg-[#05070C]/85 text-[#38BDF8]"
                        : "border-amber-500/40 bg-[#05070C]/85 text-[#E5B842]"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full animate-pulse ${
                        frozenEligible ? "bg-[#38BDF8]" : "bg-[#E5B842]"
                      }`}
                    />
                    {frozenEligible ? "-18°C ACTIVE" : "PAN-INDIA"}
                  </span>
                </div>

                {/* Stage Content */}
                {heroStage === "studio" || !mountWebglHero ? (
                  <div
                    onClick={() => {
                      if (heroStage !== "studio") setMountWebglHero(true);
                    }}
                    className="relative h-full w-full cursor-pointer"
                  >
                    <img
                      src="/assets/editorial/hero-poster.webp"
                      alt="Food-service packaging boxes paired with golden fries and steamed momos"
                      width={780}
                      height={439}
                      fetchPriority="high"
                      className="h-full w-full object-cover object-center"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070C] via-[#05070C]/25 to-black/25" />
                  </div>
                ) : (
                  <Suspense
                    fallback={
                      <div className="relative h-full w-full">
                        <img
                          src="/assets/editorial/hero-poster.webp"
                          alt="Food-service packaging boxes paired with golden fries and steamed momos"
                          className="h-full w-full object-cover object-center opacity-70"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-[#05070C]/45 text-xs text-slate-200">
                          <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[#05070C]/85 px-3 py-1">
                            <Sparkles className="h-3.5 w-3.5 animate-pulse text-[#E5B842]" />
                            LOADING 3D...
                          </span>
                        </div>
                      </div>
                    }
                  >
                    <NexusThreeCanvas
                      mode={heroStage === "radar3d" ? "cold_radar" : "dual_showcase"}
                      frozenEligible={frozenEligible}
                      pincode={activeDelivery?.pincode ?? "516269"}
                      lidOpen={boxLidOpen}
                      className="h-full w-full"
                    />
                  </Suspense>
                )}

                {/* Bottom Interactive Action Strip */}
                <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex items-end justify-between gap-2">
                  <div className="pointer-events-auto flex items-center gap-2">
                    {heroStage === "box3d" && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHapticTap("light");
                          setMountWebglHero(true);
                          setBoxLidOpen((v) => !v);
                        }}
                        className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[#E5B842]/45 bg-[#05070C]/85 px-3 py-1 text-[10px] font-bold text-[#E5B842] backdrop-blur-xl hover:bg-[#E5B842] hover:text-[#05070C] transition cursor-pointer"
                      >
                        <Box className="h-3 w-3" />
                        {boxLidOpen ? "Close Lid" : "Open 3D Box"}
                      </button>
                    )}
                    {heroStage === "radar3d" && (
                      <span className="font-mono-tech rounded-full border border-[#38BDF8]/35 bg-[#05070C]/85 px-3 py-1 text-[10px] font-bold text-[#38BDF8] backdrop-blur-xl">
                        Rayachoty · 50 km Cold Dome
                      </span>
                    )}
                    {heroStage === "studio" && (
                      <div>
                        <div className="font-mono-tech text-[9.5px] uppercase tracking-[0.18em] text-slate-300">
                          RAIS AGENCIES · RAYACHOTY
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-white">
                          Dual-Zone Commercial Storefront
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPinModalOpen(true)}
                    className="font-mono-tech pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-[#05070C]/85 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-md hover:border-[#E5B842] cursor-pointer"
                  >
                    <MapPin className="h-3 w-3 text-[#E5B842]" />
                    {activeDelivery?.pincode ?? "516269"}
                  </button>
                </div>
              </div>
            </div>

            {/* Left Column: Geometric Headline + Neural AI Command + Dual Zone Bento */}
            <div className="relative z-10 min-w-0 lg:col-span-6 lg:order-1 space-y-4 sm:space-y-5">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="space-y-2"
              >
                <h1 className="font-display text-[28px] sm:text-5xl font-bold leading-[1.04] tracking-[-0.03em] text-white">
                  {t.heroTitle}
                </h1>
                <p className="max-w-lg text-xs sm:text-base leading-relaxed text-slate-300/90">
                  {t.heroSubtitle}
                </p>
              </motion.div>

              {/* Neural AI Command Bar with subtle scanning laser sweep */}
              <div className="space-y-2">
                <form
                  onSubmit={handleHomeSearchSubmit}
                  className="command-ring relative overflow-hidden rounded-2xl p-[1px] shadow-[0_12px_36px_-10px_rgba(229,184,66,0.22)]"
                >
                  <div
                    aria-hidden="true"
                    className="animate-nexus-scan pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#E5B842]/35 to-transparent"
                  />
                  <div className="relative flex items-center gap-1.5 rounded-[15px] bg-[#0B101B]/98 p-1.5">
                    <span className="ml-2 flex h-2 w-2 shrink-0 rounded-full bg-[#E5B842] shadow-[0_0_8px_#E5B842]" />
                    <input
                      type="search"
                      value={homeSearchDraft}
                      onChange={(e) => setHomeSearchDraft(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      aria-label="Search RAIS products from home"
                      className="min-w-0 flex-1 bg-transparent! border-none! px-2 py-1.5 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleHomeVoice}
                      aria-label="Voice search"
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition cursor-pointer ${
                        listening
                          ? "bg-rose-600 text-white animate-pulse"
                          : "bg-white/[0.07] text-slate-200 hover:bg-white/15"
                      }`}
                    >
                      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </button>
                    <Link
                      to="/assistant"
                      onClick={() => triggerHapticTap("light")}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-br from-[#F3CA52] to-[#C8971C] px-3 text-[11px] font-extrabold text-[#05070C] keep-dark-ink hover:brightness-105"
                    >
                      <Sparkles className="h-3.5 w-3.5 keep-dark-ink" />
                      <span>{t.navAssistant}</span>
                    </Link>
                  </div>
                </form>

                {/* Instant AI Command Chips */}
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {[
                    { label: "Items under ₹500", q: "Show products under ₹500" },
                    { label: "Burger cafe kit", q: "I need packaging for a burger cafe" },
                    { label: "Chicken momos", q: "Find chicken momos" },
                  ].map((chip) => (
                    <Link
                      key={chip.label}
                      to={`/assistant?q=${encodeURIComponent(chip.q)}`}
                      className="shrink-0 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[10.5px] font-medium text-slate-300 hover:border-[#E5B842]/50 hover:text-[#E5B842] transition"
                    >
                      ✦ {chip.label}
                    </Link>
                  ))}
                </div>
              </div>

              {/* Dual Spatial Zone Launchpad */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-0.5">
                <motion.div whileTap={{ scale: 0.97 }}>
                  <Link
                    to="/catalog?fulfilment=NATIONAL_PACKAGING"
                    className="group block relative overflow-hidden rounded-2xl border border-[#E5B842]/35 bg-gradient-to-br from-[#19150C] via-[#111521] to-[#0B0F1A] p-3.5 sm:p-4 text-left hover:border-[#E5B842]/80 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[9.5px] font-bold uppercase tracking-wider text-[#E5B842]">
                        {t.packagingZoneTag}
                      </span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E5B842]/15 text-[#E5B842]">
                        <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                    <div className="mt-2 font-display text-sm sm:text-base font-bold text-white leading-tight">
                      {t.shopPackaging}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-slate-400 line-clamp-1">
                      {t.shopPackagingSub}
                    </div>
                  </Link>
                </motion.div>

                <motion.div whileTap={{ scale: 0.97 }}>
                  <Link
                    to="/catalog?fulfilment=LOCAL_FROZEN"
                    className="group block relative overflow-hidden rounded-2xl border border-[#38BDF8]/35 bg-gradient-to-br from-[#091827] via-[#0E1624] to-[#0B0F1A] p-3.5 sm:p-4 text-left hover:border-[#38BDF8]/80 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[9.5px] font-bold uppercase tracking-wider text-[#38BDF8]">
                        {t.frozenZoneTag}
                      </span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#38BDF8]/15 text-[#38BDF8]">
                        <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                    <div className="mt-2 font-display text-sm sm:text-base font-bold text-white leading-tight">
                      {t.shopFrozen}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-slate-400 line-clamp-1">
                      {t.shopFrozenSub}
                    </div>
                  </Link>
                </motion.div>
              </div>
            </div>
          </div>

          {/* Monospace Precision Telemetry Bar */}
          <div className="mt-5 grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/[0.08] bg-white/[0.03] py-2.5 text-center backdrop-blur-sm">
            <div className="px-2">
              <div className="font-mono-tech text-xs sm:text-sm font-bold text-white">
                {storeData?.stats.totalCategories ?? 15} DEPTS
              </div>
              <div className="text-[9.5px] text-slate-400">Food &amp; Packaging</div>
            </div>
            <div className="px-2">
              <div className="font-mono-tech text-xs sm:text-sm font-bold text-[#E5B842]">
                {storeData?.stats.verifiedPincodesCount ?? 23}+ PINS
              </div>
              <div className="text-[9.5px] text-slate-400">Live Delivery Check</div>
            </div>
            <div className="px-2">
              <div className="font-mono-tech text-xs sm:text-sm font-bold text-[#38BDF8]">
                B2B SLABS
              </div>
              <div className="text-[9.5px] text-slate-400">Retail + Trade</div>
            </div>
          </div>
        </div>
      </section>

      {/* Dark-Adaptive Spatial Department Capsule Strip (Fixed Height Skeleton Prevents CLS) */}
      <section
        aria-label="Spatial category launch rail"
        className="border-b border-black/5 dark:border-white/[0.07] bg-white/75 dark:bg-[#070B14] py-3 min-h-[69px]"
      >
        <div className="mx-auto max-w-7xl px-3.5 sm:px-6">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 scroll-smooth">
            {storeData && storeData.categories.length > 0
              ? storeData.categories.map((cat) => {
                  const isFrozen = cat.fulfilmentType === "LOCAL_FROZEN";
                  return (
                    <Link
                      key={cat.id}
                      to={`/categories/${cat.slug}`}
                      className="tap-spring group flex shrink-0 items-center gap-2 rounded-full border border-black/8 dark:border-white/12 bg-white dark:bg-[#101726] py-1.5 pl-1.5 pr-3 text-xs font-bold text-[#171717] dark:text-slate-100 hover:border-[#E5B842] transition"
                    >
                      <span className="studio-plinth keep-light-photo relative h-8 w-8 shrink-0 overflow-hidden rounded-full p-0.5">
                        <img
                          src={
                            cat.imageUrl ||
                            (isFrozen
                              ? "/assets/placeholders/frozen-coldchain-view.svg"
                              : "/assets/placeholders/packaging-spec-view.svg")
                          }
                          alt={cat.name}
                          width={32}
                          height={32}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full rounded-full object-contain"
                        />
                      </span>
                      <span className="whitespace-nowrap text-[11px]">{cat.name}</span>
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          isFrozen ? "bg-[#38BDF8]" : "bg-[#E5B842]"
                        }`}
                      />
                    </Link>
                  );
                })
              : Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-[44px] w-32 shrink-0 animate-pulse rounded-full bg-white/10"
                  />
                ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl min-w-0 space-y-10 sm:space-y-14 px-3.5 pt-6 sm:px-6 sm:pt-10">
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
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-rose-900 px-3.5 py-2 text-xs font-bold text-white"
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

        {/* 1. Interactive 3D Spatial Spotlight Carousel & Swipe Deck */}
        {loadingHome && !storeData && (
          <section className="space-y-4">
            <div className="h-12 w-64 animate-pulse rounded-xl bg-white/[0.06]" />
            <div className="h-[460px] animate-pulse rounded-[28px] border border-white/10 bg-white/[0.04]" />
          </section>
        )}
        {storeData && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-[#E5B842]">
                  INTERACTIVE SPATIAL SHOWCASE
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#171717]">
                  Spotlight Stage &amp; Quick Procurement
                </h2>
              </div>

              <div className="inline-flex rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0D1322] p-1 self-start">
                {(
                  [
                    { key: "best_sellers", label: "Best Sellers" },
                    { key: "offers", label: "Pack Deals" },
                    { key: "new_arrivals", label: "New Arrivals" },
                  ] as const
                ).map((tab) => {
                  const active = highlightTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        triggerHapticTap("light");
                        setHighlightTab(tab.key);
                      }}
                      className={`relative rounded-xl px-3 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                        active
                          ? "text-[#E5B842]"
                          : "text-[#737373] hover:text-[#171717]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="highlight-tab-pill"
                          transition={{ type: "spring", stiffness: 450, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-[#070A11] dark:bg-white/10"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <SpatialProductCoverflow
              items={highlightItems}
              activeDelivery={activeDelivery}
            />
          </section>
        )}

        {/* 2. 2026 Commercial Kit Architect (Split Packaging + Frozen Simulator) */}
        {storeData && fullCatalogPool.length > 0 && (
          <KitchenKitArchitect
            catalogPool={fullCatalogPool}
            activeDelivery={activeDelivery}
          />
        )}

        {/* 3. Continuous Kinetic Brands Marquee */}
        {featuredBrands.length > 0 && (
          <section className="cv-auto space-y-3 overflow-hidden">
            <div className="flex items-center justify-between gap-4">
              <div className="font-mono-tech text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#737373]">
                VERIFIED PARTNER BRANDS
              </div>
              <Link
                to="/catalog"
                className="text-xs font-extrabold text-[#171717] hover:text-[#E5B842] transition"
              >
                Explore All Brands →
              </Link>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-black/5 dark:border-white/[0.08] bg-white/60 dark:bg-[#0B101C]/70 py-3">
              <div className="animate-nexus-marquee gap-3 px-3">
                {[...featuredBrands, ...featuredBrands].map((brand, idx) => (
                  <Link
                    key={`${brand.id}-${idx}`}
                    to={`/catalog?brand=${encodeURIComponent(brand.slug)}`}
                    className="flex shrink-0 items-center gap-2.5 rounded-xl border border-black/8 dark:border-white/10 bg-white dark:bg-[#121A2B] px-3.5 py-2 hover:border-[#E5B842] transition"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#070A11] text-[10px] font-extrabold text-[#E5B842]">
                      {brand.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <div className="whitespace-nowrap text-xs font-bold text-[#171717]">
                        {brand.name}
                      </div>
                      <div className="font-mono-tech text-[9.5px] text-[#737373]">
                        {brand.productCount ?? 0} SKUs
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 4. Compact Personalized Rail (Only When Relevant User Data Exists) */}
        {(personalized?.frequentlyPurchased.length ||
          continueShoppingItems.length ||
          personalized?.popularNearYou.length) ? (
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="inline-flex items-center gap-2 font-display text-lg sm:text-xl font-bold text-[#171717]">
                  <Clock className="h-4 w-4 text-[#E5B842]" />
                  {personalized && personalized.frequentlyPurchased.length > 0
                    ? "Quick Restock & Recent"
                    : activeDelivery?.pincode
                      ? `Curated for PIN ${activeDelivery.pincode}`
                      : "Popular Near Rayachoty"}
                </h2>
              </div>
              <Link
                to="/catalog"
                className="shrink-0 text-xs font-extrabold text-[#171717] hover:text-[#E5B842]"
              >
                View All →
              </Link>
            </div>
            <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-1">
              {(personalized?.frequentlyPurchased.length
                ? personalized.frequentlyPurchased
                : continueShoppingItems.length > 0
                  ? continueShoppingItems
                  : personalized?.popularNearYou ?? []
              )
                .slice(0, 6)
                .map((item) => (
                  <div key={item.id} className="w-[180px] sm:w-[220px] shrink-0 snap-start">
                    <ProductPreviewCard item={item} activeDelivery={activeDelivery} />
                  </div>
                ))}
            </div>
          </section>
        ) : null}

        {/* 5. Dual-Zone Architectural Portals (Packaging vs Frozen Vault Horizontal Snap) */}
        {storeData && (
          <div className="grid gap-5 lg:grid-cols-2 min-w-0">
            <section
              id="packaging-section"
              className="scroll-mt-24 min-w-0 overflow-hidden rounded-3xl border border-[#E5B842]/25 bg-white dark:bg-[#0B101C] p-4 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF7EB] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#8F6B13] dark:text-[#F6D365]">
                  <Truck className="h-3.5 w-3.5" />
                  Pan-India Dispatch
                </div>
                <Link
                  to="/catalog?fulfilment=NATIONAL_PACKAGING"
                  className="text-xs font-bold text-[#E5B842] hover:underline"
                >
                  All Packaging →
                </Link>
              </div>
              <h2 className="font-display text-xl font-bold text-[#171717]">
                Packaging Engineering
              </h2>
              <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-1">
                {storeData.packagingPreviews.map((item) => (
                  <div key={item.id} className="w-[170px] shrink-0 snap-start">
                    <ProductPreviewCard item={item} activeDelivery={activeDelivery} />
                  </div>
                ))}
              </div>
            </section>

            <section
              id="frozen-section"
              className="scroll-mt-24 min-w-0 overflow-hidden rounded-3xl border border-[#38BDF8]/25 bg-[#070B14] p-4 sm:p-6 text-white space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#38BDF8]/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
                  <Snowflake className="h-3.5 w-3.5" />
                  -18°C · {storeData.store.frozenRadiusKm} km Zone
                </div>
                <Link
                  to="/catalog?fulfilment=LOCAL_FROZEN"
                  className="text-xs font-bold text-[#38BDF8] hover:underline"
                >
                  All Frozen →
                </Link>
              </div>
              <h2 className="font-display text-xl font-bold text-white">
                Cold-Chain Frozen Vault
              </h2>
              <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-1">
                {storeData.frozenPreviews.map((item) => (
                  <div key={item.id} className="w-[170px] shrink-0 snap-start">
                    <ProductPreviewCard item={item} activeDelivery={activeDelivery} />
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 6. Active Campaigns */}
        {personalized && personalized.promotions.length > 0 && (
          <section aria-label="Editorial Campaigns" className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#9A7110]">
                <Tag className="h-3.5 w-3.5" />
                Active RAIS Campaigns
              </div>
              <Link
                to="/catalog?tag=offers"
                className="text-xs font-extrabold text-[#171717] hover:text-[#B98916]"
              >
                All Deals →
              </Link>
            </div>
            <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible">
              {personalized.promotions.slice(0, 3).map((promo) => {
                const termsOpen = expandedPromoId === promo.id;
                return (
                  <article
                    key={promo.id}
                    className="flex w-[84%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-black/5 bg-white p-4 sm:w-auto sm:p-5 shadow-xs space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#070A11] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#E5B842]">
                          {promo.badgeText}
                        </span>
                        {promo.endsAt && (
                          <span className="text-[10px] font-semibold text-[#737373]">
                            Till {new Date(promo.endsAt).toLocaleDateString("en-IN")}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-[#171717]">
                        {promo.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#737373] line-clamp-2">
                        {promo.subtitle}
                      </p>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-black/5">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={promo.targetUrl}
                          className="inline-flex items-center gap-1 rounded-full bg-[#070A11] px-3.5 py-1.5 text-xs font-extrabold text-[#E5B842] hover:bg-slate-900"
                        >
                          <span>{promo.ctaLabel}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPromoId(termsOpen ? null : promo.id)
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#737373] hover:text-[#171717] cursor-pointer"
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
                        <p className="rounded-xl bg-[#F7F7F5] p-2.5 text-[11px] text-[#737373]">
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

        {/* 7. Collapsible Full 15-Department Index */}
        {storeData && storeData.categories.length > 0 && (
          <section className="cv-auto space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#171717]">
                  All {storeData.stats.totalCategories ?? 15} Store Departments
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAllDepts((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full border border-black/10 dark:border-white/15 px-3.5 py-1.5 text-xs font-bold text-[#171717] cursor-pointer"
              >
                <span>{showAllDepts ? "Collapse" : "Expand Grid"}</span>
                {showAllDepts ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            {showAllDepts && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-4">
                {storeData.categories.map((cat) => (
                  <CategoryCard key={cat.id} category={cat} />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Delivery Serviceability Checker & Wholesale CTA */}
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
    </div>
  );
}
