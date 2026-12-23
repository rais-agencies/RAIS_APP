import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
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
import { ProductPreviewCard } from "../components/ProductPreviewCard";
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

type HighlightTab = "best_sellers" | "offers" | "new_arrivals";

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
  const [homeSearchDraft, setHomeSearchDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [expandedPromoId, setExpandedPromoId] = useState<string | null>(null);
  const [nativeUrlDraft, setNativeUrlDraft] = useState(() =>
    getConfiguredApiBase(),
  );
  const [showAdvancedEndpoint, setShowAdvancedEndpoint] = useState(false);
  const brandsRailRef = useRef<HTMLDivElement>(null);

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

  const continueShoppingItems = useMemo(() => {
    if (personalized && personalized.recentlyViewed.length > 0) {
      return personalized.recentlyViewed;
    }
    if (!storeData || recentlyViewedIds.length === 0) return [];
    const pool = [
      ...storeData.bestSellers,
      ...storeData.packagingPreviews,
      ...storeData.frozenPreviews,
      ...storeData.specialOffers,
      ...storeData.newArrivals,
    ];
    const map = new Map(pool.map((p) => [p.id, p]));
    return recentlyViewedIds
      .map((id) => map.get(id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 4);
  }, [personalized, storeData, recentlyViewedIds]);

  const highlightItems = useMemo(() => {
    if (!storeData) return [];
    if (highlightTab === "best_sellers") return storeData.bestSellers;
    if (highlightTab === "new_arrivals") return storeData.newArrivals;
    return storeData.specialOffers;
  }, [storeData, highlightTab]);

  const featuredBrands = useMemo(() => {
    if (!storeData) return [];
    const featured = storeData.brands.filter((b) => b.isFeatured);
    return (featured.length > 0 ? featured : storeData.brands).slice(0, 10);
  }, [storeData]);

  return (
    <div>
      {/* 2050 Above-The-Fold Spatial Hero & Split-Zone Bento Launchpad */}
      <section className="nexus-dot-grid relative overflow-hidden bg-[#05070C] text-white border-b border-white/[0.08]">
        {/* Atmospheric Ambient Lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-28 top-6 h-80 w-80 rounded-full bg-[#E5B842]/16 blur-[90px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-[#38BDF8]/16 blur-[90px]"
        />

        <div className="relative mx-auto max-w-7xl px-3.5 pt-3 pb-6 sm:px-6 sm:pt-8 sm:pb-10">
          <div className="grid gap-5 lg:grid-cols-12 lg:items-center lg:gap-10">
            {/* Cinematic Studio Stage — Featured Directly Above the Fold on Mobile & Desktop Right */}
            <div className="lg:col-span-6 lg:order-2">
              <div className="relative overflow-hidden rounded-[24px] border border-white/[0.12] bg-[#0B111E] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85)]">
                <img
                  src="/assets/editorial/hero-editorial.jpg"
                  alt="Food-service packaging boxes paired with golden fries and steamed momos"
                  className="h-52 sm:h-72 lg:h-[400px] w-full object-cover object-center scale-[1.01]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070C] via-[#05070C]/30 to-black/25" />

                {/* Top Spatial HUD Telemetry Chips */}
                <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                  <span className="font-mono-tech inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-[#05070C]/80 px-2.5 py-1 text-[9.5px] sm:text-[10px] font-bold tracking-wider text-[#38BDF8] backdrop-blur-xl">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8] animate-pulse" />
                    -18°C COLD CHAIN
                  </span>
                  <span className="font-mono-tech inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#E5B842]/30 bg-[#05070C]/80 px-2.5 py-1 text-[9.5px] sm:text-[10px] font-bold tracking-wider text-[#E5B842] backdrop-blur-xl">
                    PAN-INDIA
                  </span>
                </div>

                {/* Overlapping Editorial Status Strip Inside Bottom Scrim */}
                <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-3">
                  <div>
                    <div className="font-mono-tech text-[9.5px] uppercase tracking-[0.18em] text-slate-300">
                      RAIS AGENCIES · RAYACHOTY
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-white">
                      Dual-Zone Commercial Storefront
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPinModalOpen(true)}
                    className="font-mono-tech inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-md hover:border-[#E5B842] cursor-pointer"
                  >
                    <MapPin className="h-3 w-3 text-[#E5B842]" />
                    {activeDelivery?.pincode ?? "516269"}
                  </button>
                </div>
              </div>
            </div>

            {/* Left Column: Geometric Headline + Neural AI Command Bar + Bento Zone Launchpad */}
            <div className="relative z-10 lg:col-span-6 lg:order-1 space-y-4 sm:space-y-5">
              <div className="space-y-2">
                <h1 className="font-display text-[28px] sm:text-5xl font-bold leading-[1.04] tracking-[-0.03em] text-white">
                  {t.heroTitle}
                </h1>
                <p className="max-w-lg text-xs sm:text-base leading-relaxed text-slate-300/90">
                  {t.heroSubtitle}
                </p>
              </div>

              {/* 2050 Neural AI Command Bar */}
              <div className="space-y-2">
                <form
                  onSubmit={handleHomeSearchSubmit}
                  className="command-ring rounded-2xl p-[1px] shadow-[0_12px_36px_-10px_rgba(229,184,66,0.2)]"
                >
                  <div className="flex items-center gap-1.5 rounded-[15px] bg-[#0B101B]/95 p-1.5 backdrop-blur-2xl">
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
                      className="shrink-0 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10.5px] font-medium text-slate-300 hover:border-[#E5B842]/50 hover:text-[#E5B842] transition"
                    >
                      ✦ {chip.label}
                    </Link>
                  ))}
                </div>
              </div>

              {/* 2050 Bento Split-Zone Launchpad */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-0.5">
                <Link
                  to="/catalog?fulfilment=NATIONAL_PACKAGING"
                  className="tap-spring group relative overflow-hidden rounded-2xl border border-[#E5B842]/30 bg-gradient-to-br from-[#19150C] via-[#111521] to-[#0B0F1A] p-3.5 sm:p-4 text-left hover:border-[#E5B842]/70 transition"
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

                <Link
                  to="/catalog?fulfilment=LOCAL_FROZEN"
                  className="tap-spring group relative overflow-hidden rounded-2xl border border-[#38BDF8]/30 bg-gradient-to-br from-[#091827] via-[#0E1624] to-[#0B0F1A] p-3.5 sm:p-4 text-left hover:border-[#38BDF8]/70 transition"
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
              </div>
            </div>
          </div>

          {/* Nothing-Inspired Monospace Precision Telemetry Strip */}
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

      {/* Horizontal Department Quick-Jump Rail (Clean Below Hero) */}
      {storeData && storeData.categories.length > 0 && (
        <section
          aria-label="Quick category stories"
          className="border-b border-black/5 bg-white/90 py-3.5"
        >
          <div className="mx-auto max-w-7xl px-3.5 sm:px-6">
            <div className="no-scrollbar flex items-start gap-3 overflow-x-auto pb-0.5 scroll-smooth">
              {storeData.categories.map((cat) => {
                const isFrozen = cat.fulfilmentType === "LOCAL_FROZEN";
                return (
                  <Link
                    key={cat.id}
                    to={`/categories/${cat.slug}`}
                    className="tap-spring group flex w-[68px] sm:w-[76px] shrink-0 flex-col items-center gap-1.5 text-center"
                  >
                    <div className="studio-plinth relative h-13 w-13 sm:h-15 sm:w-15 overflow-hidden rounded-2xl p-1.5 transition-transform duration-300 group-hover:-translate-y-0.5">
                      <img
                        src={
                          cat.imageUrl ||
                          (isFrozen
                            ? "/assets/placeholders/frozen-coldchain-view.svg"
                            : "/assets/placeholders/packaging-spec-view.svg")
                        }
                        alt={cat.name}
                        loading="lazy"
                        className="h-full w-full rounded-xl object-contain transition duration-300 group-hover:scale-105"
                      />
                      <span
                        aria-hidden="true"
                        className={`absolute bottom-1 right-1 h-2 w-2 rounded-full ring-2 ring-white/90 ${
                          isFrozen ? "bg-[#38BDF8]" : "bg-[#E5B842]"
                        }`}
                      />
                    </div>
                    <span className="line-clamp-2 text-[10px] sm:text-[11px] font-semibold leading-tight text-[#171717] group-hover:text-[#E5B842]">
                      {cat.name}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <div className="mx-auto max-w-7xl space-y-10 sm:space-y-14 px-3.5 pt-6 sm:px-6 sm:pt-10">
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

        {/* Editorial Campaigns & Promotions (with validity + Terms) */}
        {personalized && personalized.promotions.length > 0 && (
          <section aria-label="Editorial Campaigns" className="space-y-4">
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

        {/* Featured Highlights / Best Sellers / Pack Deals (Moved Higher for 2026 Mobile Conversion) */}
        {storeData && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#171717]">
                  Top Movers &amp; Pack Deals
                </h2>
                <p className="text-xs sm:text-sm text-[#737373]">
                  Tap Add 1 or save automatically with 5+ pack slab pricing
                </p>
              </div>

              <div className="inline-flex rounded-2xl border border-[#EAE9E4] bg-white p-1 self-start shadow-2xs">
                {(
                  [
                    { key: "best_sellers", label: "Best Sellers" },
                    { key: "offers", label: "Pack Deals" },
                    { key: "new_arrivals", label: "New Arrivals" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setHighlightTab(tab.key)}
                    className={`tap-spring rounded-xl px-3.5 py-2 text-xs font-extrabold cursor-pointer ${
                      highlightTab === tab.key
                        ? "bg-[#070A11] text-[#E5B842] shadow-xs"
                        : "text-[#737373] hover:text-[#171717]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {highlightItems.length === 0 ? (
              <div className="rounded-2xl border border-[#EAE9E4] bg-white p-8 text-center text-sm text-[#737373]">
                No specials matching this filter right now.{" "}
                <Link
                  to="/catalog"
                  className="font-bold text-[#171717] underline"
                >
                  Browse full catalogue
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
                {highlightItems.map((item) => (
                  <ProductPreviewCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Dynamic Personalized Sections (Only Shown When Relevant Items Exist) */}
        {personalized && personalized.frequentlyPurchased.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#171717]">
                  Frequently Purchased by You
                </h2>
                <p className="text-xs sm:text-sm text-[#737373]">
                  Quick restock from your past RAIS orders
                </p>
              </div>
              <Link
                to="/orders"
                className="shrink-0 text-xs font-extrabold text-[#171717] hover:text-[#B98916]"
              >
                Order History →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {personalized.frequentlyPurchased.slice(0, 4).map((item) => (
                <ProductPreviewCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}

        {continueShoppingItems.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="inline-flex items-center gap-2 text-lg sm:text-2xl font-extrabold tracking-tight text-[#171717]">
                  <Clock className="h-5 w-5 text-[#C59824]" />
                  Continue Shopping
                </h2>
                <p className="text-xs sm:text-sm text-[#737373]">
                  Recently inspected items picked up where you left off
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {continueShoppingItems.slice(0, 4).map((item) => (
                <ProductPreviewCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}

        {personalized && personalized.popularNearYou.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#171717]">
                  {activeDelivery?.pincode
                    ? `Popular Near ${activeDelivery.pincode}`
                    : "Popular Near Rayachoty"}
                </h2>
                <p className="text-xs sm:text-sm text-[#737373]">
                  Filtered for active delivery rules in your zone
                </p>
              </div>
              <Link
                to="/catalog"
                className="shrink-0 text-xs font-extrabold text-[#171717] hover:text-[#B98916]"
              >
                Explore All →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {personalized.popularNearYou.slice(0, 4).map((item) => (
                <ProductPreviewCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}

        {personalized && personalized.bulkDeals.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#171717]">
                  Best Multi-Pack &amp; Bulk Deals
                </h2>
                <p className="text-xs sm:text-sm text-[#737373]">
                  Lower per-unit slab pricing on cartons &amp; 5+ packs
                </p>
              </div>
              <Link
                to="/catalog?tag=offers"
                className="shrink-0 text-xs font-extrabold text-[#171717] hover:text-[#B98916]"
              >
                View Deals →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {personalized.bulkDeals.slice(0, 4).map((item) => (
                <ProductPreviewCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}

        {/* Explore All 15 Granular Categories */}
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#171717]">
                Shop by Department
              </h2>
              <p className="text-xs sm:text-sm text-[#737373]">
                {storeData?.stats.totalCategories ?? 15} specialized frozen &amp;
                packaging categories
              </p>
            </div>
            <Link
              to="/catalog"
              className="shrink-0 whitespace-nowrap text-xs font-extrabold text-[#171717] hover:text-[#B98916] transition"
            >
              Browse All →
            </Link>
          </div>

          {loadingHome ? (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-56 animate-pulse rounded-2xl bg-white border border-[#EAE9E4]"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-4">
              {storeData?.categories.map((cat) => (
                <CategoryCard key={cat.id} category={cat} />
              ))}
            </div>
          )}
        </section>

        {/* Brands You Trust Carousel */}
        {featuredBrands.length > 0 && (
          <section className="space-y-3.5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#171717]">
                  Brands You Trust
                </h2>
                <p className="text-xs sm:text-sm text-[#737373]">
                  McCain, Amul, TRIKEN, ITC Master Chef, Milky Mist, Del Monte &amp; more
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <div className="hidden sm:flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      brandsRailRef.current?.scrollBy({
                        left: -260,
                        behavior: "smooth",
                      })
                    }
                    aria-label="Scroll brands left"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E6E5E1] bg-white text-[#171717] hover:border-[#070A11] cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      brandsRailRef.current?.scrollBy({
                        left: 260,
                        behavior: "smooth",
                      })
                    }
                    aria-label="Scroll brands right"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E6E5E1] bg-white text-[#171717] hover:border-[#070A11] cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                <Link
                  to="/catalog"
                  className="shrink-0 whitespace-nowrap text-xs font-extrabold text-[#171717] hover:text-[#B98916] transition"
                >
                  All Brands →
                </Link>
              </div>
            </div>

            <div
              ref={brandsRailRef}
              className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 scroll-smooth"
            >
              {featuredBrands.map((brand) => (
                <Link
                  key={brand.id}
                  to={`/catalog?brand=${encodeURIComponent(brand.slug)}`}
                  className="card-3d flex shrink-0 items-center gap-3 rounded-2xl border border-[#EAE9E4] bg-white px-3.5 py-2.5 hover:border-[#070A11]"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#070A11] text-[11px] font-extrabold text-[#E5B842]">
                    {brand.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-[#171717]">
                      {brand.name}
                    </div>
                    <div className="text-[10.5px] text-[#737373]">
                      {brand.productCount ?? 0} SKUs
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Distinct Experience 1: PACKAGING */}
        {storeData && (
          <section id="packaging-section" className="scroll-mt-24 space-y-5">
            <div className="card-3d overflow-hidden rounded-3xl border border-[#EAE9E4] bg-white">
              <div className="grid lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-6 p-5 sm:p-10 space-y-3.5">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF7EB] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#8F6B13]">
                    <Truck className="h-3.5 w-3.5" />
                    Nationwide Shipping Across India
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#171717]">
                    Packaging That Represents Your Business.
                  </h2>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#737373]">
                    Corrugated pizza boxes, burger boxes, food containers, ripple
                    paper cups, butter paper, dips, ketchups, syrups, and kitchen
                    spices dispatched nationwide.
                  </p>
                  <div className="pt-1">
                    <Link
                      to="/catalog?fulfilment=NATIONAL_PACKAGING"
                      className="tap-spring inline-flex items-center gap-2 rounded-xl bg-[#070A11] px-5 py-2.5 text-xs font-extrabold text-[#E5B842] hover:bg-slate-900"
                    >
                      Explore All Packaging
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
                <div className="lg:col-span-6 h-52 sm:h-72 lg:h-80 overflow-hidden bg-[#F7F7F5]">
                  <img
                    src="/assets/editorial/packaging-editorial.jpg"
                    alt="Pizza boxes, burger boxes, containers, paper cups, and butter wrapping paper"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {storeData.packagingPreviews.map((item) => (
                <ProductPreviewCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}

        {/* Distinct Experience 2: FROZEN FOODS */}
        {storeData && (
          <section id="frozen-section" className="scroll-mt-24 space-y-5">
            <div className="card-3d overflow-hidden rounded-3xl border border-slate-800 bg-[#070A11] text-white">
              <div className="grid lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-6 h-52 sm:h-72 lg:h-80 overflow-hidden order-2 lg:order-1">
                  <img
                    src="/assets/editorial/frozen-editorial.jpg"
                    alt="Crispy French fries, nuggets, steamed momos, melted mozzarella pizza, and sweet corn"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="lg:col-span-6 p-5 sm:p-10 space-y-3.5 order-1 lg:order-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#38BDF8]/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
                    <Snowflake className="h-3.5 w-3.5" />
                    Local Delivery · Within {storeData.store.frozenRadiusKm} km
                    of Rayachoty
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    Your Favourite Frozen Food Essentials.
                  </h2>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
                    French fries, frozen momos, burger buns, mozzarella &amp; dairy,
                    chicken &amp; veg snacks, ice cream tubs, and seafood kept strictly
                    at -18°C cold chain.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      to="/catalog?fulfilment=LOCAL_FROZEN"
                      className="tap-spring inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] px-5 py-2.5 text-xs font-extrabold text-[#070A11] hover:bg-[#5ecbfa]"
                    >
                      Explore Frozen Foods
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    {activeDelivery && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                        <MapPin className="h-3.5 w-3.5 text-[#38BDF8]" />
                        {activeDelivery.frozen.eligible
                          ? `Eligible for ${activeDelivery.location?.city ?? activeDelivery.pincode}`
                          : `PIN ${activeDelivery.pincode} outside 50 km`}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {storeData.frozenPreviews.map((item) => (
                <ProductPreviewCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}

        {/* Delivery Serviceability Checker */}
        <section>
          <DeliveryChecker
            result={activeDelivery}
            quickPincodes={quickPincodes}
            isChecking={checkingPin}
            error={pinError}
            onCheckPincode={checkPincode}
          />
        </section>

        {/* Business / Wholesale CTA */}
        <WholesaleCta />
      </div>
    </div>
  );
}
