import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  RefreshCw,
  RotateCcw,
  Snowflake,
  Truck,
} from "lucide-react";
import type { StorefrontHomeResponse } from "@rais/shared";
import { CategoryCard } from "../components/CategoryCard";
import { DeliveryChecker } from "../components/DeliveryChecker";
import { ProductPreviewCard } from "../components/ProductPreviewCard";
import { WholesaleCta } from "../components/WholesaleCta";
import { useAuth } from "../context/AuthContext";
import { useDelivery } from "../context/DeliveryContext";
import {
  fetchStorefrontHome,
  getConfiguredApiBase,
  isNativeApp,
  setNativeApiBase,
} from "../lib/api";

type HighlightTab = "best_sellers" | "new_arrivals" | "offers";

export function HomePage() {
  const {
    activeDelivery,
    quickPincodes,
    checkingPin,
    pinError,
    checkPincode,
  } = useDelivery();
  const { user, loadingAuth } = useAuth();

  const [storeData, setStoreData] = useState<StorefrontHomeResponse | null>(
    null,
  );
  const [loadingHome, setLoadingHome] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [highlightTab, setHighlightTab] =
    useState<HighlightTab>("best_sellers");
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
    <div className="space-y-12 sm:space-y-16">
      {/* Editorial Full-Width Hero */}
      <section className="relative overflow-hidden bg-[#070A11] text-white">
        <div className="relative mx-auto max-w-7xl">
          <div className="grid lg:grid-cols-12 lg:items-center min-h-[420px] sm:min-h-[480px]">
            {/* Editorial Copy Left */}
            <div className="relative z-10 lg:col-span-6 px-4 py-12 sm:px-6 lg:py-16 space-y-6">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#E5B842]">
                RAIS Agencies · Rayachoty
              </p>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-white">
                Everything Your Food Business Needs.
              </h1>

              <p className="max-w-lg text-sm sm:text-base leading-relaxed text-slate-300">
                Quality packaging and frozen food products. Delivered with
                convenience.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Link
                  to="/catalog?fulfilment=NATIONAL_PACKAGING"
                  className="inline-flex items-center justify-between gap-4 rounded-xl bg-[#E5B842] px-5 py-3.5 text-left text-[#070A11] hover:bg-[#f0c75a] transition shadow-sm"
                >
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold tracking-wide uppercase">
                      SHOP PACKAGING
                    </div>
                    <div className="text-[11px] font-semibold text-[#070A11]/80">
                      Nationwide delivery
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>

                <Link
                  to="/catalog?fulfilment=LOCAL_FROZEN"
                  className="inline-flex items-center justify-between gap-4 rounded-xl border border-[#38BDF8]/55 bg-[#0C1524]/85 px-5 py-3.5 text-left text-white hover:border-[#38BDF8] hover:bg-[#111e33] transition"
                >
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold tracking-wide uppercase text-[#38BDF8]">
                      SHOP FROZEN FOODS
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Local delivery within 50 km
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                </Link>
              </div>
            </div>

            {/* Studio Editorial Photograph Right */}
            <div className="lg:col-span-6 h-64 sm:h-80 lg:h-[480px] relative overflow-hidden">
              <img
                src="/assets/editorial/hero-editorial.jpg"
                alt="Food-service packaging boxes paired with golden fries and steamed momos"
                className="h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070A11] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#070A11] lg:via-[#070A11]/25 lg:to-transparent" />
            </div>
          </div>
        </div>
      </section>

      {/* Service-Benefit Strip */}
      <section className="-mt-12 sm:-mt-16 border-b border-[#EAE9E4] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FBF7EB] text-[#C59824]">
                <Truck className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#171717]">
                  Nationwide Packaging Delivery
                </div>
                <div className="text-[11px] text-[#737373]">
                  Courier shipping across India
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F0F9FF] text-[#0284C7]">
                <Snowflake className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#171717]">
                  Local Frozen Food Delivery
                </div>
                <div className="text-[11px] text-[#737373]">
                  50 km cold-chain around Rayachoty
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F7F7F5] text-[#070A11]">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#171717]">
                  Retail &amp; Wholesale Pricing
                </div>
                <div className="text-[11px] text-[#737373]">
                  Dedicated carton &amp; B2B rates
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F7F7F5] text-[#070A11]">
                <RotateCcw className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#171717]">
                  Easy Repeat Ordering
                </div>
                <div className="text-[11px] text-[#737373]">
                  Instant reorder from order history
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-14 px-4 sm:px-6">
        {homeError && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <span>{homeError}</span>
              <button
                type="button"
                onClick={() => void loadInitialData()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-900 px-3.5 py-2 text-xs font-bold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>

            {isNativeApp() && (
              <div className="border-t border-rose-200/80 pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-rose-800">
                    Check your Wi-Fi / mobile data or contact RAIS support on{" "}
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
                      placeholder="https://api.yourdomain.com"
                      className="flex-1 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs text-[#171717]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setNativeApiBase(nativeUrlDraft);
                        window.location.reload();
                      }}
                      className="rounded-lg bg-[#070A11] px-3.5 py-2 font-bold text-[#E5B842]"
                    >
                      Save &amp; Retry
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Brands You Trust Carousel Strip */}
        {featuredBrands.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#171717]">
                  Brands You Trust
                </h2>
                <p className="text-xs sm:text-sm text-[#737373]">
                  Authorized food-service and frozen supply partners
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
                  className="shrink-0 whitespace-nowrap text-xs font-bold text-[#171717] hover:text-[#C59824] transition"
                >
                  View All Brands →
                </Link>
              </div>
            </div>

            <div
              ref={brandsRailRef}
              className="no-scrollbar flex gap-3 overflow-x-auto pb-1 scroll-smooth"
            >
              {featuredBrands.map((brand) => (
                <Link
                  key={brand.id}
                  to={`/catalog?brand=${encodeURIComponent(brand.slug)}`}
                  className="flex shrink-0 items-center gap-3 rounded-xl border border-[#EAE9E4] bg-white px-4 py-3 hover:border-[#070A11] hover:shadow-xs transition"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F7F7F5] text-xs font-extrabold text-[#070A11]">
                    {brand.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-[#171717]">
                      {brand.name}
                    </div>
                    <div className="text-[11px] text-[#737373]">
                      {brand.productCount ?? 0} SKUs
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Shop by Category */}
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#171717]">
                Explore Categories
              </h2>
              <p className="text-xs sm:text-sm text-[#737373]">
                {storeData?.stats.totalCategories ?? 8} dedicated packaging &amp;
                cold-chain frozen departments
              </p>
            </div>
            <Link
              to="/catalog"
              className="shrink-0 whitespace-nowrap text-xs font-bold text-[#171717] hover:text-[#C59824] transition"
            >
              Browse All →
            </Link>
          </div>

          {loadingHome ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-60 animate-pulse rounded-xl bg-white border border-[#EAE9E4]"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 sm:gap-5">
              {storeData?.categories.map((cat) => (
                <CategoryCard key={cat.id} category={cat} />
              ))}
            </div>
          )}
        </section>

        {/* Distinct Experience 1: PACKAGING */}
        {storeData && (
          <section id="packaging-section" className="scroll-mt-24 space-y-6">
            <div className="overflow-hidden rounded-2xl border border-[#EAE9E4] bg-white">
              <div className="grid lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-6 p-6 sm:p-10 space-y-4">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF7EB] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#8F6B13]">
                    <Truck className="h-3.5 w-3.5" />
                    Nationwide Shipping Across India
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#171717]">
                    Packaging That Represents Your Business.
                  </h2>
                  <p className="text-sm leading-relaxed text-[#737373]">
                    Corrugated pizza boxes, burger boxes, food containers, paper
                    cups, butter paper, sauces, syrups, and kitchen seasonings
                    delivered reliably across India.
                  </p>
                  <div className="pt-1">
                    <Link
                      to="/catalog?fulfilment=NATIONAL_PACKAGING"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#070A11] px-5 py-2.5 text-xs font-bold text-[#E5B842] hover:bg-slate-900 transition"
                    >
                      Explore All Packaging
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
                <div className="lg:col-span-6 h-56 sm:h-72 lg:h-80 overflow-hidden bg-[#F7F7F5]">
                  <img
                    src="/assets/editorial/packaging-editorial.jpg"
                    alt="Pizza boxes, burger boxes, containers, paper cups, and butter wrapping paper"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
              {storeData.packagingPreviews.map((item) => (
                <ProductPreviewCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}

        {/* Distinct Experience 2: FROZEN FOODS */}
        {storeData && (
          <section id="frozen-section" className="scroll-mt-24 space-y-6">
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#070A11] text-white">
              <div className="grid lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-6 h-56 sm:h-72 lg:h-80 overflow-hidden order-2 lg:order-1">
                  <img
                    src="/assets/editorial/frozen-editorial.jpg"
                    alt="Crispy French fries, nuggets, steamed momos, melted mozzarella pizza, and sweet corn"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="lg:col-span-6 p-6 sm:p-10 space-y-4 order-1 lg:order-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#38BDF8]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                    <Snowflake className="h-3.5 w-3.5" />
                    Local Delivery · Within {storeData.store.frozenRadiusKm} km
                    of Rayachoty
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    Your Favourite Frozen Food Essentials.
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-300">
                    Crispy French fries, tender chicken nuggets, artisan momos,
                    frozen snacks, sweet corn, and diced mozzarella handled
                    strictly under local -18°C cold-chain dispatch.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      to="/catalog?fulfilment=LOCAL_FROZEN"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-5 py-2.5 text-xs font-extrabold text-[#070A11] hover:bg-[#5ecbfa] transition"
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

            <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
              {storeData.frozenPreviews.map((item) => (
                <ProductPreviewCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}

        {/* Featured Highlights / Best Sellers / Offers */}
        {storeData && (
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#171717]">
                  Best Sellers &amp; Featured Essentials
                </h2>
                <p className="text-xs sm:text-sm text-[#737373]">
                  Popular commercial and retail selections at RAIS Agencies
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-[#EAE9E4] bg-white p-1 self-start">
                {(
                  [
                    { key: "best_sellers", label: "Best Sellers" },
                    { key: "new_arrivals", label: "New Arrivals" },
                    ...(storeData.specialOffers.length > 0
                      ? [{ key: "offers" as const, label: "Offers" }]
                      : []),
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setHighlightTab(tab.key)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      highlightTab === tab.key
                        ? "bg-[#070A11] text-[#E5B842]"
                        : "text-[#737373] hover:text-[#171717]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {highlightItems.length > 0 ? (
              <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
                {highlightItems.map((item) => (
                  <ProductPreviewCard key={item.id} item={item} />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#D4D3CE] bg-white p-8 text-center text-xs text-[#737373]">
                No special promotional offers are currently running. Check back
                soon or browse our full packaging and frozen catalogues.
              </div>
            )}
          </section>
        )}

        {/* Live PIN-Code Delivery Checker */}
        <DeliveryChecker
          result={activeDelivery}
          quickPincodes={quickPincodes}
          isChecking={checkingPin}
          error={pinError}
          onCheckPincode={checkPincode}
        />

        {/* Business Wholesale Program CTA */}
        <WholesaleCta />
      </div>
    </div>
  );
}
