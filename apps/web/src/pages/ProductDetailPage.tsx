import { Suspense, lazy, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Box,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Heart,
  Image as ImageIcon,
  Lock,
  MapPin,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Truck,
  X,
  XCircle,
  ZoomIn,
} from "lucide-react";
import type { ProductDetail } from "@rais/shared";
import { ProductPreviewCard } from "../components/ProductPreviewCard";
import { ProductDetailSkeleton } from "../components/Skeletons";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useDelivery } from "../context/DeliveryContext";
import { useThemeLanguage } from "../context/ThemeLanguageContext";
import { fetchProductDetail, formatPaiseToInr } from "../lib/api";
import { triggerHapticTap } from "../lib/haptics";

const NexusThreeCanvas = lazy(() =>
  import("../components/three/NexusThreeCanvas").then((m) => ({
    default: m.NexusThreeCanvas,
  })),
);

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { activeDelivery, setPinModalOpen } = useDelivery();
  const { user, wishlistIds, toggleWishlist } = useAuth();
  const { addToCart } = useCart();
  const { trackProductView } = useThemeLanguage();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [galleryView, setGalleryView] = useState<"photo" | "3d">("photo");
  const [lidOpen, setLidOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingCart, setAddingCart] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setSelectedImageIdx(0);
    setGalleryView("photo");
    setLidOpen(false);

    fetchProductDetail(slug, controller.signal)
      .then((detail) => {
        setProduct(detail);
        setQuantity(Math.max(detail.minOrderQty, 1));
        trackProductView(detail.id, Boolean(user));
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Could not load product details",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [slug, user?.wholesaleApproved, user, trackProductView]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomOpen(false);
    };
    const onBack = (e: Event) => {
      e.preventDefault();
      setZoomOpen(false);
    };
    window.addEventListener("keydown", onEsc);
    window.addEventListener("rais:close-overlay", onBack);
    return () => {
      window.removeEventListener("keydown", onEsc);
      window.removeEventListener("rais:close-overlay", onBack);
    };
  }, [zoomOpen]);

  if (loading) {
    return <ProductDetailSkeleton />;
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-xl px-4 pt-12">
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center space-y-3">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-600" />
          <h1 className="text-xl font-bold text-[#171717]">
            {error ?? "Product not found"}
          </h1>
          <p className="text-sm text-[#737373]">
            The requested item may be unavailable or moved.
          </p>
          <Link
            to="/catalog"
            className="inline-block rounded-lg bg-[#070A11] px-5 py-2.5 text-xs font-bold text-[#E5B842]"
          >
            Back to Catalogue
          </Link>
        </div>
      </div>
    );
  }

  const isFrozen = product.fulfilmentType === "LOCAL_FROZEN";
  const fallbackImg = isFrozen
    ? "/assets/placeholders/frozen-coldchain-view.svg"
    : "/assets/placeholders/packaging-spec-view.svg";
  const activeImage = product.images[selectedImageIdx] ?? product.images[0];
  const isWishlisted = wishlistIds.includes(product.id);

  const isDeliveryEligible = activeDelivery
    ? isFrozen
      ? activeDelivery.frozen.eligible
      : activeDelivery.packaging.serviceable
    : null;

  const weightKg = (product.weightGrams / 1000).toFixed(2);
  const purchasable =
    product.pricingStatus === "CONFIGURED" &&
    product.stockStatus === "IN_STOCK" &&
    !product.isTemporarilyUnavailable;

  const retailEffectivePaise =
    product.promoPricePaise ?? product.retailPricePaise;
  const wholesaleEffectivePaise =
    product.wholesaleAccess.visible &&
    product.wholesaleAccess.unitPricePaise !== null &&
    product.wholesaleAccess.unitPricePaise !== undefined
      ? (product.wholesaleAccess.promoPricePaise ??
        product.wholesaleAccess.unitPricePaise)
      : null;
  const matchingSlab =
    product.wholesaleAccess.visible && product.wholesaleAccess.slabs
      ? ([...product.wholesaleAccess.slabs]
          .sort((a, b) => b.minQty - a.minQty)
          .find((slab) => quantity >= slab.minQty) ?? null)
      : null;
  const matchingRetailSlab =
    !product.wholesaleAccess.visible && product.bulkSlabs
      ? ([...product.bulkSlabs]
          .sort((a, b) => b.minQty - a.minQty)
          .find((slab) => quantity >= slab.minQty) ?? null)
      : null;
  const activeUnitPrice = matchingSlab
    ? (matchingSlab.promoPricePaise ?? matchingSlab.unitPricePaise)
    : matchingRetailSlab
      ? (matchingRetailSlab.promoPricePaise ?? matchingRetailSlab.unitPricePaise)
      : (wholesaleEffectivePaise ?? retailEffectivePaise);

  const discountPct =
    product.promoPricePaise !== null &&
    product.retailPricePaise !== null &&
    product.retailPricePaise > 0 &&
    product.promoPricePaise < product.retailPricePaise
      ? Math.round(
          ((product.retailPricePaise - product.promoPricePaise) /
            product.retailPricePaise) *
            100,
        )
      : null;

  const handleAddToCartClick = async () => {
    triggerHapticTap("medium");
    setAddError(null);
    setAddedSuccess(true);
    try {
      await addToCart(product.id, quantity, true, {
        name: product.name,
        slug: product.slug,
        sku: product.sku,
        fulfilmentType: product.fulfilmentType,
        imageUrl: activeImage?.imageUrl ?? product.imageUrl,
        packSize: product.packSize,
        unit: product.unit,
        weightGrams: product.weightGrams,
        minOrderQty: product.minOrderQty,
        unitPricePaise: activeUnitPrice ?? product.retailPricePaise ?? 0,
        pricingTierApplied: product.wholesaleAccess.visible
          ? "WHOLESALE"
          : "RETAIL",
        isSampleListing: product.isSampleListing,
      });
      window.setTimeout(() => setAddedSuccess(false), 2000);
    } catch (err) {
      setAddedSuccess(false);
      setAddError(err instanceof Error ? err.message : "Could not add to cart");
    } finally {
      setAddingCart(false);
    }
  };

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-12 pb-32 md:pb-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-[#737373]"
        >
          <Link to="/" className="hover:text-[#171717]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link to="/catalog" className="hover:text-[#171717]">
            Catalogue
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link
            to={`/categories/${product.category.slug}`}
            className="hover:text-[#171717]"
          >
            {product.category.name}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-[#171717]">{product.name}</span>
        </nav>

        {/* Main Gallery Left + Product Details Right */}
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Gallery */}
          <div className="lg:col-span-6 space-y-3.5">
            <div
              className={`relative aspect-square overflow-hidden rounded-[24px] shadow-xs ${
                galleryView === "3d"
                  ? "border border-white/15 bg-gradient-to-b from-[#0E1628] via-[#080D18] to-[#05070C]"
                  : "studio-plinth keep-light-photo p-6"
              }`}
            >
              {galleryView === "3d" ? (
                <Suspense
                  fallback={
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-slate-300">
                      <Sparkles className="h-6 w-6 animate-pulse text-[#E5B842]" />
                      <span className="font-mono-tech">LOADING 3D VIEWPORT...</span>
                    </div>
                  }
                >
                  <NexusThreeCanvas
                    mode={isFrozen ? "cold_radar" : "box_inspector"}
                    frozenEligible={activeDelivery ? activeDelivery.frozen.eligible : true}
                    pincode={activeDelivery?.pincode ?? "516269"}
                    productName={product.name}
                    lidOpen={lidOpen}
                    hintPosition="bottom-right"
                    className="h-full w-full"
                  />
                </Suspense>
              ) : (
                <img
                  src={activeImage?.imageUrl ?? fallbackImg}
                  alt={activeImage?.altText || product.name}
                  width={600}
                  height={600}
                  decoding="async"
                  onClick={() => setZoomOpen(true)}
                  onError={(e) => {
                    if (e.currentTarget.src !== fallbackImg) {
                      e.currentTarget.src = fallbackImg;
                    }
                  }}
                  className="h-full w-full cursor-zoom-in object-contain"
                />
              )}

              {/* Bottom-Left 3D / Photo View Mode Switcher */}
              <div className="absolute bottom-4 left-4 z-20 flex items-center gap-1.5">
                <div className="inline-flex rounded-full border border-black/10 bg-white/95 p-0.5 shadow-sm backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticTap("light");
                      setGalleryView("photo");
                    }}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition cursor-pointer ${
                      galleryView === "photo"
                        ? "bg-[#070A11] text-[#E5B842]"
                        : "text-[#171717]"
                    }`}
                  >
                    <ImageIcon className="h-3 w-3" />
                    Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticTap("light");
                      setGalleryView("3d");
                    }}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition cursor-pointer ${
                      galleryView === "3d"
                        ? "bg-[#070A11] text-[#E5B842]"
                        : "text-[#171717]"
                    }`}
                  >
                    <Box className="h-3 w-3" />
                    3D Lab
                  </button>
                </div>

                {galleryView === "3d" && !isFrozen && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticTap("light");
                      setLidOpen((v) => !v);
                    }}
                    className="rounded-full bg-[#E5B842] px-2.5 py-1 text-[10.5px] font-extrabold text-[#070A11] keep-dark-ink shadow-sm cursor-pointer"
                  >
                    {lidOpen ? "Seal Lid" : "Open Lid"}
                  </button>
                )}
              </div>

              {galleryView === "photo" && (
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Zoom product image"
                  className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#171717] ring-1 ring-[#EAE9E4] shadow-xs hover:bg-[#070A11] hover:text-[#E5B842] cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                  <span>Zoom</span>
                </button>
              )}

              <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                    isFrozen
                      ? "bg-[#F0F9FF] text-[#0284C7] ring-1 ring-[#38BDF8]/45"
                      : "bg-[#FBF7EB] text-[#8F6B13] ring-1 ring-[#E5B842]/50"
                  }`}
                >
                  {isFrozen ? (
                    <Snowflake className="h-3.5 w-3.5" />
                  ) : (
                    <Truck className="h-3.5 w-3.5" />
                  )}
                  {isFrozen ? "50 km Rayachoty Cold-Chain" : "Pan-India Courier"}
                </span>
                {discountPct !== null && (
                  <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
                    {discountPct}% OFF
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={async () => {
                  if (!user) {
                    navigate("/login");
                    return;
                  }
                  await toggleWishlist(product.id);
                }}
                aria-label={
                  isWishlisted ? "Remove from wishlist" : "Save to wishlist"
                }
                className={`absolute right-4 top-4 rounded-full p-2.5 shadow-xs transition cursor-pointer ${
                  isWishlisted
                    ? "bg-rose-600 text-white"
                    : "bg-[#F7F7F5] text-[#737373] hover:text-rose-600"
                }`}
              >
                <Heart
                  className={`h-5 w-5 ${isWishlisted ? "fill-current" : ""}`}
                />
              </button>
            </div>

            {product.images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {product.images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`studio-plinth keep-light-photo h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 p-1.5 transition cursor-pointer ${
                      selectedImageIdx === idx
                        ? "border-[#070A11] ring-2 ring-[#E5B842]/50"
                        : "border-[#EAE9E4] opacity-75 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.imageUrl}
                      alt={img.altText || `${product.name} view ${idx + 1}`}
                      width={80}
                      height={80}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        if (e.currentTarget.src !== fallbackImg) {
                          e.currentTarget.src = fallbackImg;
                        }
                      }}
                      className="h-full w-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info Panel */}
          <div className="lg:col-span-6 space-y-6 rounded-2xl border border-[#EAE9E4] bg-white p-6 sm:p-8 shadow-xs">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-[#737373]">
                {product.brand ? (
                  <Link
                    to={`/catalog?brand=${encodeURIComponent(product.brand.slug)}`}
                    className="text-[#C59824] hover:underline"
                  >
                    {product.brand.name}
                  </Link>
                ) : (
                  <span className="text-[#C59824]">{product.category.name}</span>
                )}
                <span>SKU: {product.sku}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#171717]">
                {product.name}
              </h1>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="rounded-lg border border-[#E5B842] bg-[#FBF7EB] px-3 py-1 text-xs font-bold text-[#070A11]">
                  {product.packSize} · {product.unit}
                </span>
                <span className="rounded-lg border border-[#EAE9E4] bg-[#F7F7F5] px-3 py-1 text-xs font-semibold text-[#737373]">
                  {weightKg} kg
                </span>
              </div>

              <p className="pt-2 text-sm leading-relaxed text-[#737373]">
                {product.description || product.shortDescription}
              </p>

              {/* Size / Pack Variant Switcher */}
              {product.variants && product.variants.length > 1 && (
                <div className="pt-3 space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#737373]">
                    Choose Pack / Size Variant
                  </div>
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                    {product.variants.map((v) => {
                      const isCurrent = v.slug === product.slug;
                      const eff = v.promoPricePaise ?? v.retailPricePaise;
                      return (
                        <Link
                          key={v.id}
                          to={`/products/${v.slug}`}
                          className={`flex flex-col justify-between rounded-xl px-3 py-2 text-xs font-bold transition ${
                            isCurrent
                              ? "bg-[#070A11] text-[#E5B842] shadow-xs dark:bg-[#E5B842] dark:text-[#070A11]"
                              : "bg-[#F7F7F5] text-[#171717] hover:bg-[#EAE9E4]"
                          }`}
                        >
                          <span className="leading-snug line-clamp-2">{v.variantLabel}</span>
                          {eff !== null && (
                            <span className="text-[11px] opacity-80">
                              {formatPaiseToInr(eff)}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Pricing & B2B Slabs */}
            <div className="space-y-3 border-t border-[#F2F1EC] pt-4">
              {product.pricingStatus === "CONFIGURED" &&
              product.retailPricePaise !== null ? (
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-[#737373]">
                      Retail Price
                    </div>
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-3xl font-extrabold text-[#171717]">
                        {formatPaiseToInr(
                          product.promoPricePaise ?? product.retailPricePaise,
                        )}
                      </span>
                      {product.promoPricePaise !== null && (
                        <span className="text-sm text-[#737373] line-through">
                          {formatPaiseToInr(product.retailPricePaise)}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      product.stockStatus === "IN_STOCK"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {product.stockStatus === "IN_STOCK"
                      ? "In Stock"
                      : "Out of Stock"}
                  </span>
                </div>
              ) : (
                <div className="rounded-xl border border-[#EAE9E4] bg-[#F7F7F5] p-4 text-xs text-[#737373]">
                  <strong className="text-[#171717]">
                    Trade Quote Available:
                  </strong>{" "}
                  Call{" "}
                  <a
                    href="tel:9347453135"
                    className="font-bold text-[#171717] underline"
                  >
                    9347453135
                  </a>{" "}
                  for current spot pricing and wholesale availability.
                </div>
              )}

              {product.wholesaleAccess.visible ? (
                <div className="rounded-xl border border-[#E5B842] bg-[#FBF7EB] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-[#070A11]">
                      <Building2 className="h-4 w-4 text-[#C59824]" />
                      Wholesale Pricing
                    </span>
                    <span className="text-base font-extrabold text-[#070A11]">
                      {product.wholesaleAccess.unitPricePaise
                        ? formatPaiseToInr(
                            product.wholesaleAccess.promoPricePaise ??
                              product.wholesaleAccess.unitPricePaise,
                          )
                        : "Contact Trade Desk"}
                    </span>
                  </div>
                  {product.wholesaleAccess.slabs &&
                    product.wholesaleAccess.slabs.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {product.wholesaleAccess.slabs.map((slab) => (
                          <button
                            key={slab.minQty}
                            type="button"
                            onClick={() => setQuantity(slab.minQty)}
                            className="rounded-lg border border-[#E5B842] bg-white px-3 py-1.5 font-bold text-[#070A11] hover:bg-[#F7F7F5]"
                          >
                            {slab.minQty}+ {product.unit}:{" "}
                            {formatPaiseToInr(
                              slab.promoPricePaise ?? slab.unitPricePaise,
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE9E4] bg-[#F7F7F5] px-4 py-3 text-xs">
                  <div className="flex items-center gap-2 text-[#737373]">
                    <Lock className="h-4 w-4 shrink-0 text-[#C59824]" />
                    <span>
                      <strong className="text-[#171717]">
                        Business Customer?
                      </strong>{" "}
                      Unlock carton &amp; wholesale pricing.
                    </span>
                  </div>
                  <Link
                    to="/wholesale"
                    className="shrink-0 font-bold text-[#070A11] underline decoration-[#E5B842] decoration-2"
                  >
                    Apply
                  </Link>
                </div>
              )}
            </div>

            {/* Public Volume Pack Slabs (1+, 5+) */}
            {purchasable && product.bulkSlabs && product.bulkSlabs.length > 1 && (
              <div className="rounded-2xl border border-[#F3D8D0] bg-[#FFF8F6] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#C83E2B]">
                    Multi-Pack Volume Savings
                  </div>
                  {(() => {
                    const baseRate =
                      product.bulkSlabs[0]?.promoPricePaise ??
                      product.bulkSlabs[0]?.unitPricePaise ??
                      0;
                    const bestRate =
                      product.bulkSlabs[product.bulkSlabs.length - 1]
                        ?.promoPricePaise ??
                      product.bulkSlabs[product.bulkSlabs.length - 1]
                        ?.unitPricePaise ??
                      baseRate;
                    const diff = baseRate - bestRate;
                    return diff > 0 && baseRate > 0 ? (
                      <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                        Save {formatPaiseToInr(diff)}/{product.unit.toLowerCase()} (
                        {Math.round((diff / baseRate) * 100)}% off)
                      </span>
                    ) : null;
                  })()}
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.bulkSlabs.map((slab) => (
                    <motion.button
                      key={slab.minQty}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setQuantity(slab.minQty)}
                      className={`rounded-xl border px-3 py-2 text-xs font-extrabold cursor-pointer transition ${
                        quantity >= slab.minQty
                          ? "border-[#070A11] bg-[#070A11] text-[#E5B842]"
                          : "border-[#F0B8AC] bg-white text-[#171717] hover:border-[#070A11]"
                      }`}
                    >
                      {slab.minQty}+ {product.unit}:{" "}
                      {formatPaiseToInr(
                        slab.promoPricePaise ?? slab.unitPricePaise,
                      )}
                      /{product.unit.toLowerCase()}
                    </motion.button>
                  ))}
                </div>
                {/* Interactive Live Bulk Margin Slider */}
                <div className="pt-2 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#737373]">
                    <span>Simulate pack volume: {quantity} {product.unit}</span>
                    {activeUnitPrice && product.retailPricePaise && activeUnitPrice < product.retailPricePaise && (
                      <span className="font-mono-tech font-bold text-emerald-600">
                        You save {formatPaiseToInr((product.retailPricePaise - activeUnitPrice) * quantity)}
                      </span>
                    )}
                  </div>
                  <input
                    type="range"
                    min={Math.max(1, product.minOrderQty)}
                    max={Math.max(15, (product.bulkSlabs[product.bulkSlabs.length - 1]?.minQty ?? 5) * 3)}
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    aria-label="Simulate bulk order quantity"
                    className="h-1.5 w-full cursor-pointer accent-[#E5B842]"
                  />
                </div>
              </div>
            )}

            {/* Quantity + Add to Cart */}
            <div className="space-y-3 border-t border-[#F2F1EC] pt-4">
              {purchasable && (
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-[#171717]">
                      Quantity
                    </div>
                    <div className="text-[11px] text-[#737373]">
                      Min {product.minOrderQty} {product.unit}
                      {product.cartonQuantity
                        ? ` · Carton ${product.cartonQuantity}`
                        : ""}
                    </div>
                  </div>

                  <div className="inline-flex items-center rounded-lg border border-[#E2E1DC] bg-[#F7F7F5]">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() =>
                        setQuantity((q) => Math.max(product.minOrderQty, q - 1))
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-l-lg text-[#171717] hover:bg-white cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-[3rem] text-center text-sm font-bold text-[#171717]">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => setQuantity((q) => q + 1)}
                      className="flex h-10 w-10 items-center justify-center rounded-r-lg text-[#171717] hover:bg-white cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {addError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {addError}
                </div>
              )}

              {purchasable ? (
                <button
                  type="button"
                  disabled={addingCart}
                  onClick={() => void handleAddToCartClick()}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#070A11] px-6 py-3.5 text-sm font-bold text-[#E5B842] hover:bg-slate-900 disabled:opacity-50 transition cursor-pointer"
                >
                  {addedSuccess ? (
                    <>
                      <Check className="h-4 w-4" />
                      Added to Cart
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" />
                      {addingCart ? "Adding..." : "Add to Cart"}
                    </>
                  )}
                </button>
              ) : (
                <a
                  href="tel:9347453135"
                  className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#E2E1DC] bg-[#F7F7F5] px-6 py-3 text-xs font-bold text-[#171717] hover:border-[#070A11]"
                >
                  Call 9347453135 for Quote &amp; Availability
                </a>
              )}
            </div>

            {/* Live PIN Eligibility */}
            <div
              className={`rounded-xl border p-4 space-y-1.5 ${
                isDeliveryEligible === true
                  ? isFrozen
                    ? "border-sky-200 bg-[#F0F9FF]"
                    : "border-emerald-200 bg-emerald-50/50"
                  : isDeliveryEligible === false
                    ? "border-rose-200 bg-rose-50/50"
                    : "border-[#EAE9E4] bg-[#F7F7F5]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#171717]">
                  {isDeliveryEligible === true ? (
                    <CheckCircle2
                      className={`h-4 w-4 ${
                        isFrozen ? "text-[#0284C7]" : "text-emerald-600"
                      }`}
                    />
                  ) : isDeliveryEligible === false ? (
                    <XCircle className="h-4 w-4 text-rose-600" />
                  ) : (
                    <MapPin className="h-4 w-4 text-[#C59824]" />
                  )}
                  <span>
                    {activeDelivery
                      ? `Delivery Check · ${activeDelivery.pincode}${
                          activeDelivery.location
                            ? ` (${activeDelivery.location.city})`
                            : ""
                        }`
                      : "Delivery Eligibility"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPinModalOpen(true)}
                  className="rounded-lg border border-[#E2E1DC] bg-white px-2.5 py-1 text-[11px] font-bold text-[#171717]"
                >
                  Change PIN
                </button>
              </div>
              <p className="text-xs text-[#737373]">
                {activeDelivery
                  ? isFrozen
                    ? activeDelivery.frozen.message
                    : activeDelivery.packaging.message
                  : "Set your PIN code to verify packaging courier or 50 km Rayachoty frozen serviceability."}
              </p>
            </div>
          </div>
        </div>

        {/* Specifications Table */}
        <section className="rounded-2xl border border-[#EAE9E4] bg-white p-6 sm:p-8 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C59824]">
            <Package className="h-4 w-4" />
            Product Specifications
          </div>
          <h2 className="mt-1 text-xl font-extrabold text-[#171717]">
            Details &amp; Fulfilment
          </h2>
          <dl className="mt-4 divide-y divide-[#F2F1EC] border-t border-[#F2F1EC] text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 py-3 gap-1">
              <dt className="font-semibold text-[#737373]">Fulfilment Group</dt>
              <dd className="sm:col-span-2 font-medium text-[#171717]">
                {isFrozen
                  ? "Local Cold-Chain Frozen (50 km radius from Rayachoty)"
                  : "Nationwide Packaging Courier (Across India)"}
              </dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 py-3 gap-1">
              <dt className="font-semibold text-[#737373]">Pack Size</dt>
              <dd className="sm:col-span-2 font-medium text-[#171717]">
                {product.packSize} ({product.unit}) · {weightKg} kg
              </dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 py-3 gap-1">
              <dt className="font-semibold text-[#737373]">Tax &amp; HSN</dt>
              <dd className="sm:col-span-2 font-medium text-[#171717]">
                HSN {product.hsnCode || "2106"} ·{" "}
                {((product.gstRateBps ?? 500) / 100).toFixed(0)}% GST (Included in retail price)
              </dd>
            </div>
            {Object.entries(product.specifications)
              .filter(([key]) => key.toLowerCase() !== "fulfilment group")
              .map(([key, value]) => (
                <div key={key} className="grid grid-cols-1 sm:grid-cols-3 py-3 gap-1">
                  <dt className="font-semibold text-[#737373]">{key}</dt>
                  <dd className="sm:col-span-2 font-medium text-[#171717]">
                    {value}
                  </dd>
                </div>
              ))}
          </dl>
        </section>

        {/* Related Products */}
        {product.relatedItems.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#171717]">
                  Related {isFrozen ? "Frozen Essentials" : "Packaging & Supplies"}
                </h2>
                <p className="text-xs sm:text-sm text-[#737373]">
                  More items available in this delivery zone
                </p>
              </div>
              <Link
                to={`/catalog?fulfilment=${product.fulfilmentType}`}
                className="shrink-0 whitespace-nowrap text-xs font-bold text-[#171717] hover:text-[#C59824]"
              >
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
              {product.relatedItems.map((rel) => (
                <ProductPreviewCard key={rel.id} item={rel} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Sleek Floating Mobile Quick-Add Dock */}
      {purchasable && product.retailPricePaise !== null && (
        <div className="fixed inset-x-3 bottom-[calc(5.4rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#0A0F1A]/92 px-4 py-2.5 text-white shadow-[0_14px_38px_rgba(0,0,0,0.45)] backdrop-blur-2xl md:hidden">
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold text-slate-300">
              {product.name}
            </div>
            <div className="font-mono-tech text-sm font-bold text-[#E5B842]">
              {formatPaiseToInr(
                (activeUnitPrice ?? product.retailPricePaise) * quantity,
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={addingCart}
            onClick={() => void handleAddToCartClick()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-br from-[#F3CA52] to-[#C8971C] px-4 text-xs font-extrabold text-[#05070C] keep-dark-ink cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5 keep-dark-ink" />
            {addedSuccess
              ? "Added ✓"
              : addingCart
                ? "Adding..."
                : "Add to Cart"}
          </button>
        </div>
      )}
      {/* Image Zoom Lightbox Modal */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Product photograph zoom view"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#070A11]/85 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setZoomOpen(false);
          }}
        >
          <div className="relative w-full max-w-2xl rounded-3xl bg-white p-4 sm:p-6 shadow-2xl keep-light-photo">
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoom modal"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#070A11] text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={activeImage?.imageUrl ?? fallbackImg}
              alt={activeImage?.altText || product.name}
              className="max-h-[75vh] w-full object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
}
