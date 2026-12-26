import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Heart,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Snowflake,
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
import { formatPackLabel, formatProductDisplayName } from "../lib/displayFormat";
import { triggerHapticTap } from "../lib/haptics";

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { activeDelivery, setPinModalOpen } = useDelivery();
  const { user, wishlistIds, toggleWishlist } = useAuth();
  const { cart, cartCount, addToCart, openDrawer } = useCart();
  const { trackProductView } = useThemeLanguage();
  const touchStartXRef = useRef<number | null>(null);

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [showSpecs, setShowSpecs] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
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
    setShowSpecs(false);
    setDescExpanded(false);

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

  const displayName = formatProductDisplayName(product.name);
  const displayPack = formatPackLabel(product.packSize);
  const isCountPack = /\b(nos|pcs|pieces?|sachets?|wrap|bun|cup)\b/i.test(
    `${product.packSize} ${product.unit}`,
  );
  const activeUnitRatePaise =
    !isCountPack &&
    product.weightGrams >= 250 &&
    activeUnitPrice !== null &&
    activeUnitPrice > 0
      ? Math.round((activeUnitPrice * 1000) / product.weightGrams)
      : null;
  const activeUnitRateSuffix = /\b(litre|liter|\d+\s*l)\b/i.test(
    `${product.packSize} ${product.unit}`,
  )
    ? "L"
    : "kg";
  const currentCartQty =
    cart
      ? [...cart.packagingGroup.items, ...cart.frozenGroup.items].find(
          (i) => i.productId === product.id,
        )?.quantity ?? 0
      : 0;

  return (
    <>
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 pt-3 sm:pt-6 space-y-6 pb-36 md:pb-8">
        {/* Compact Mobile Back Bar + Desktop Breadcrumb */}
        <div className="flex items-center justify-between gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#171717] dark:text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <span className="text-[11px] font-bold text-[#737373] truncate">
            {product.category.name}
          </span>
        </div>

        <nav
          aria-label="Breadcrumb"
          className="hidden lg:flex flex-wrap items-center gap-1.5 text-xs text-[#737373]"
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
          <span className="font-semibold text-[#171717] dark:text-white">{displayName}</span>
        </nav>

        {/* Main Gallery Left + Concise Product Purchase Panel Right */}
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start lg:gap-8">
          <div className="lg:col-span-6 space-y-3">
            <div
              onTouchStart={(e) => {
                touchStartXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = touchStartXRef.current;
                const endX = e.changedTouches[0]?.clientX;
                touchStartXRef.current = null;
                if (startX == null || endX === undefined || product.images.length <= 1) return;
                const delta = endX - startX;
                if (Math.abs(delta) < 40) return;
                triggerHapticTap("light");
                setSelectedImageIdx((idx) =>
                  delta < 0
                    ? (idx + 1) % product.images.length
                    : (idx - 1 + product.images.length) % product.images.length,
                );
              }}
              className="keep-light-photo relative aspect-[4/3] sm:aspect-square overflow-hidden rounded-2xl border border-black/8 bg-white p-4 sm:p-6 shadow-xs touch-pan-y"
            >
              <img
                src={activeImage?.imageUrl ?? fallbackImg}
                alt={activeImage?.altText || displayName}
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

              {product.images.length > 1 && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 rounded-full bg-black/5 px-2 py-1 backdrop-blur-xs md:hidden">
                  {product.images.map((img, idx) => (
                    <button
                      key={img.id}
                      type="button"
                      aria-label={`Slide ${idx + 1}`}
                      onClick={() => setSelectedImageIdx(idx)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        selectedImageIdx === idx
                          ? "w-4 bg-[#070A11]"
                          : "w-1.5 bg-black/25"
                      }`}
                    />
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label="Zoom product image"
                className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#171717] ring-1 ring-[#EAE9E4] shadow-xs cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
                <span>Zoom</span>
              </button>

              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    isFrozen
                      ? "bg-[#F0F9FF] text-[#0284C7] ring-1 ring-[#38BDF8]/45"
                      : "bg-[#FBF7EB] text-[#8F6B13] ring-1 ring-[#E5B842]/50"
                  }`}
                >
                  {isFrozen ? (
                    <Snowflake className="h-3 w-3" />
                  ) : (
                    <Truck className="h-3 w-3" />
                  )}
                  {isFrozen ? "50 km Frozen" : "Pan-India"}
                </span>
                {discountPct !== null && (
                  <span className="rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">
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
                className={`absolute right-3 top-3 rounded-full p-2 shadow-xs transition cursor-pointer ${
                  isWishlisted
                    ? "bg-rose-600 text-white"
                    : "bg-[#F4F4F2] text-[#737373] hover:text-rose-600"
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${isWishlisted ? "fill-current" : ""}`}
                />
              </button>
            </div>

            {product.images.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {product.images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`keep-light-photo h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white p-1 transition cursor-pointer ${
                      selectedImageIdx === idx
                        ? "border-[#070A11]"
                        : "border-[#EAE9E4] opacity-75 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.imageUrl}
                      alt={img.altText || `${displayName} view ${idx + 1}`}
                      width={64}
                      height={64}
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

          {/* Right: Clean Purchase Info Panel */}
          <div className="lg:col-span-6 space-y-4 rounded-2xl border border-black/8 bg-white p-4 sm:p-6 shadow-xs dark:border-white/10 dark:bg-[#111827]">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider">
                {product.brand ? (
                  <Link
                    to={`/catalog?brand=${encodeURIComponent(product.brand.slug)}`}
                    className="text-[#B98916] dark:text-[#E5B842] hover:underline"
                  >
                    {product.brand.name}
                  </Link>
                ) : (
                  <span className="text-[#B98916] dark:text-[#E5B842]">{product.category.name}</span>
                )}
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold normal-case ${
                    product.stockStatus === "IN_STOCK"
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "bg-rose-50 text-rose-700"
                  }`}
                >
                  {product.stockStatus === "IN_STOCK" ? "In Stock" : "Out of Stock"}
                </span>
              </div>

              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#12141A] dark:text-white">
                {displayName}
              </h1>

              <div className="flex items-center gap-2 text-xs font-semibold text-[#737373] dark:text-slate-400">
                <span className="rounded-md bg-[#FBF7EB] px-2 py-0.5 font-bold text-[#7D5E0D] dark:bg-[#E5B842]/15 dark:text-[#E5B842]">
                  {displayPack} · {product.unit}
                </span>
                <span>{weightKg} kg</span>
              </div>
            </div>

            {/* Pricing & Variants */}
            {product.variants && product.variants.length > 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {product.variants.map((v) => {
                  const isCurrent = v.slug === product.slug;
                  const eff = v.promoPricePaise ?? v.retailPricePaise;
                  return (
                    <Link
                      key={v.id}
                      to={`/products/${v.slug}`}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        isCurrent
                          ? "bg-[#070A11] text-[#E5B842] dark:bg-[#E5B842] dark:text-[#070A11]"
                          : "bg-[#F4F4F2] text-[#171717] dark:bg-white/10 dark:text-white"
                      }`}
                    >
                      {v.variantLabel}
                      {eff !== null ? ` · ${formatPaiseToInr(eff)}` : ""}
                    </Link>
                  );
                })}
              </div>
            )}

            <div className="border-t border-black/8 dark:border-white/10 pt-3 space-y-3">
              {product.pricingStatus === "CONFIGURED" &&
              product.retailPricePaise !== null ? (
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="font-mono-tech text-2xl sm:text-3xl font-extrabold text-[#12141A] dark:text-white">
                    {formatPaiseToInr(
                      activeUnitPrice ?? product.promoPricePaise ?? product.retailPricePaise,
                    )}
                  </span>
                  {product.promoPricePaise !== null && (
                    <span className="text-sm text-[#737373] line-through">
                      {formatPaiseToInr(product.retailPricePaise)}
                    </span>
                  )}
                  <span className="text-xs font-medium text-[#737373]">
                    / {product.unit.toLowerCase()}
                  </span>
                  {activeUnitRatePaise !== null && (
                    <span className="font-mono-tech rounded-md bg-[#F4F4F2] dark:bg-white/10 px-2 py-0.5 text-[11px] font-bold text-[#52525B] dark:text-slate-300">
                      {formatPaiseToInr(activeUnitRatePaise)}/{activeUnitRateSuffix}
                    </span>
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-[#F7F7F5] dark:bg-white/5 p-3 text-xs text-[#737373]">
                  Trade Quote Available — Call{" "}
                  <a href="tel:9347453135" className="font-bold text-[#171717] dark:text-white underline">
                    9347453135
                  </a>
                </div>
              )}

              {product.wholesaleAccess.visible && (
                <div className="rounded-xl border border-[#E5B842]/50 bg-[#FBF7EB] dark:bg-[#E5B842]/10 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 font-bold text-[#070A11] dark:text-[#FDE68A]">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-[#B48811]" />
                      Wholesale Rate
                    </span>
                    <span className="text-sm font-extrabold">
                      {product.wholesaleAccess.unitPricePaise
                        ? formatPaiseToInr(
                            product.wholesaleAccess.promoPricePaise ??
                              product.wholesaleAccess.unitPricePaise,
                          )
                        : "Call Trade Desk"}
                    </span>
                  </div>
                  {product.wholesaleAccess.slabs && product.wholesaleAccess.slabs.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {product.wholesaleAccess.slabs.map((slab) => (
                        <button
                          key={slab.minQty}
                          type="button"
                          onClick={() => setQuantity(slab.minQty)}
                          className="rounded-lg border border-[#E5B842] bg-white px-2.5 py-1 text-[11px] font-bold text-[#070A11] cursor-pointer"
                        >
                          {slab.minQty}+ · {formatPaiseToInr(slab.promoPricePaise ?? slab.unitPricePaise)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {purchasable && product.bulkSlabs && product.bulkSlabs.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {product.bulkSlabs.map((slab) => (
                    <motion.button
                      key={slab.minQty}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setQuantity(slab.minQty)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                        quantity >= slab.minQty
                          ? "border-[#070A11] bg-[#070A11] text-[#E5B842] dark:border-[#E5B842] dark:bg-[#E5B842] dark:text-[#070A11]"
                          : "border-[#E5B842]/45 bg-[#FBF7EB] text-[#6E5109] dark:bg-[#E5B842]/10 dark:text-[#FDE68A]"
                      }`}
                    >
                      {slab.minQty}+ {product.unit}:{" "}
                      {formatPaiseToInr(slab.promoPricePaise ?? slab.unitPricePaise)}
                    </motion.button>
                  ))}
                </div>
              )}
            </div>

            {/* Qty + Add to Cart */}
            <div className="space-y-2.5 border-t border-black/8 dark:border-white/10 pt-3">
              {purchasable && (
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs text-[#737373]">
                    Min {product.minOrderQty} {product.unit}
                    {product.cartonQuantity ? ` · Carton ${product.cartonQuantity}` : ""}
                  </div>

                  <div className="inline-flex items-center rounded-xl border border-black/10 bg-[#F4F4F2] dark:border-white/15 dark:bg-white/10">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => setQuantity((q) => Math.max(product.minOrderQty, q - 1))}
                      className="flex h-9 w-9 items-center justify-center rounded-l-xl text-[#171717] dark:text-white cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-tech min-w-[2.5rem] text-center text-sm font-bold text-[#171717] dark:text-white">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => setQuantity((q) => q + 1)}
                      className="flex h-9 w-9 items-center justify-center rounded-r-xl text-[#171717] dark:text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {addError && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {addError}
                </div>
              )}

              {purchasable ? (
                <button
                  type="button"
                  disabled={addingCart}
                  onClick={() => void handleAddToCartClick()}
                  className="hidden md:flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#070A11] px-6 py-3 text-sm font-bold text-[#E5B842] hover:bg-slate-900 disabled:opacity-50 transition cursor-pointer"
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
                  className="flex min-h-[42px] w-full items-center justify-center rounded-xl border border-black/10 bg-[#F4F4F2] px-5 py-2.5 text-xs font-bold text-[#171717]"
                >
                  Call 9347453135 for Quote
                </a>
              )}
            </div>

            {/* 1-Line Compact Delivery Status Pill */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F4F4F2] dark:bg-white/5 px-3 py-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0 font-semibold text-[#171717] dark:text-slate-200">
                {isDeliveryEligible === true ? (
                  <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${isFrozen ? "text-[#0284C7]" : "text-emerald-600"}`} />
                ) : isDeliveryEligible === false ? (
                  <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#B48811]" />
                )}
                <span className="truncate">
                  {activeDelivery
                    ? isDeliveryEligible === false
                      ? `Unavailable at ${activeDelivery.pincode}`
                      : `Deliverable to ${activeDelivery.pincode}${activeDelivery.location ? ` (${activeDelivery.location.city})` : ""}`
                    : "Check PIN code eligibility"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPinModalOpen(true)}
                className="shrink-0 font-bold text-[#070A11] dark:text-[#E5B842] underline cursor-pointer"
              >
                Change
              </button>
            </div>

            {/* Hyperpure-Style Scannable Kitchen Highlights Grid */}
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-black/6 bg-[#FAF9F6] dark:border-white/10 dark:bg-white/[0.03] p-2.5 text-[11px]">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#737373]">
                  Storage &amp; Dispatch
                </div>
                <div className="font-bold text-[#171717] dark:text-white">
                  {isFrozen ? "-18°C Local 50 km" : "Ambient Pan-India"}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#737373]">
                  Net Weight / Pack
                </div>
                <div className="font-bold text-[#171717] dark:text-white">
                  {weightKg} kg · {displayPack}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#737373]">
                  Order Rule
                </div>
                <div className="font-bold text-[#171717] dark:text-white">
                  Min {product.minOrderQty} {product.unit}
                  {product.cartonQuantity ? ` · Case ${product.cartonQuantity}` : ""}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#737373]">
                  Tax Invoice
                </div>
                <div className="font-bold text-[#171717] dark:text-white">
                  HSN {product.hsnCode || "2106"} · {((product.gstRateBps ?? 500) / 100).toFixed(0)}% GST
                </div>
              </div>
            </div>

            {/* Short Clipped Overview + Collapsible Full Specs & SKU Corner */}
            {(product.description || product.shortDescription) && (
              <div className="text-xs leading-relaxed text-[#52525B] dark:text-slate-400">
                <p className={descExpanded ? "" : "line-clamp-2"}>
                  {product.description || product.shortDescription}
                </p>
                <button
                  type="button"
                  onClick={() => setDescExpanded((v) => !v)}
                  className="mt-1 font-bold text-[#171717] dark:text-slate-200 underline cursor-pointer"
                >
                  {descExpanded ? "Less" : "Read more"}
                </button>
              </div>
            )}

            <div className="border-t border-black/8 dark:border-white/10 pt-2">
              <button
                type="button"
                onClick={() => setShowSpecs((v) => !v)}
                className="flex w-full items-center justify-between py-1.5 text-xs font-bold text-[#171717] dark:text-white cursor-pointer"
              >
                <span>Product Details &amp; Specifications</span>
                {showSpecs ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showSpecs && (
                <dl className="mt-2 divide-y divide-black/5 dark:divide-white/10 text-xs">
                  <div className="flex justify-between py-1.5 gap-2">
                    <dt className="text-[#737373]">Fulfilment</dt>
                    <dd className="font-medium text-right">{isFrozen ? "50 km Rayachoty Frozen" : "Pan-India Courier"}</dd>
                  </div>
                  <div className="flex justify-between py-1.5 gap-2">
                    <dt className="text-[#737373]">Weight</dt>
                    <dd className="font-medium">{weightKg} kg</dd>
                  </div>
                  <div className="flex justify-between py-1.5 gap-2">
                    <dt className="text-[#737373]">Tax / HSN</dt>
                    <dd className="font-medium">HSN {product.hsnCode || "2106"} · {((product.gstRateBps ?? 500) / 100).toFixed(0)}% GST</dd>
                  </div>
                  <div className="flex justify-between py-1.5 gap-2">
                    <dt className="text-[#737373]">Item Code</dt>
                    <dd className="font-mono-tech font-medium">{product.sku}</dd>
                  </div>
                  {Object.entries(product.specifications)
                    .filter(([key]) => key.toLowerCase() !== "fulfilment group")
                    .map(([key, value]) => (
                      <div key={key} className="flex justify-between py-1.5 gap-2">
                        <dt className="text-[#737373]">{key}</dt>
                        <dd className="font-medium text-right">{value}</dd>
                      </div>
                    ))}
                </dl>
              )}
            </div>

            {!product.wholesaleAccess.visible && (
              <div className="pt-1 text-right text-[11px] text-[#737373]">
                Business buyer?{" "}
                <Link to="/wholesale" className="font-bold text-[#070A11] dark:text-[#E5B842] underline">
                  Apply for wholesale rates
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Related Products — 1 Horizontal Row on Mobile */}
        {product.relatedItems.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base sm:text-xl font-bold text-[#171717] dark:text-white">
                Similar Items
              </h2>
              <Link
                to={`/catalog?fulfilment=${product.fulfilmentType}`}
                className="text-xs font-bold text-[#171717] dark:text-[#E5B842]"
              >
                View All →
              </Link>
            </div>
            <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible">
              {product.relatedItems.slice(0, 4).map((rel) => (
                <div key={rel.id} className="w-[162px] sm:w-auto shrink-0 snap-start">
                  <ProductPreviewCard item={rel} />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Sleek Floating Mobile Quick-Add Dock (Zero Overlap with StickyFloatingCart) */}
      {purchasable && product.retailPricePaise !== null && (
        <div className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-2.5 rounded-2xl border border-[#E5B842]/35 bg-[#070A11] px-3.5 py-2.5 text-white shadow-xl md:hidden">
          <div className="min-w-0">
            <div className="truncate text-[10.5px] font-semibold text-slate-300">
              {currentCartQty > 0
                ? `${currentCartQty} in cart · ${displayPack}`
                : `${displayPack} · Qty ${quantity}`}
            </div>
            <div className="font-mono-tech text-sm font-extrabold text-[#E5B842]">
              {formatPaiseToInr(
                (activeUnitPrice ?? product.retailPricePaise) * quantity,
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {cartCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHapticTap("light");
                  openDrawer();
                }}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 text-[11px] font-bold text-white cursor-pointer"
              >
                Cart ({cartCount})
              </button>
            )}
            <button
              type="button"
              disabled={addingCart}
              onClick={() => void handleAddToCartClick()}
              className="tap-spring inline-flex h-9 items-center gap-1 rounded-xl bg-[#E5B842] px-3.5 text-xs font-extrabold text-[#05070C] keep-dark-ink cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5 keep-dark-ink" />
              {addedSuccess
                ? "Added ✓"
                : addingCart
                  ? "…"
                  : `Add ${quantity}`}
            </button>
          </div>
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
              alt={activeImage?.altText || displayName}
              className="max-h-[75vh] w-full object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
}
