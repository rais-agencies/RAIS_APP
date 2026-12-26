import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Building2,
  Check,
  Heart,
  Minus,
  Plus,
  Snowflake,
  Truck,
} from "lucide-react";
import type { CatalogPreviewItem, DeliveryCheckResult } from "@rais/shared";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useDelivery } from "../context/DeliveryContext";
import { formatPaiseToInr } from "../lib/api";
import {
  formatPackLabel,
  formatProductDisplayName,
  getCartQuantityMap,
} from "../lib/displayFormat";
import { triggerHapticTap } from "../lib/haptics";

interface ProductPreviewCardProps {
  item: CatalogPreviewItem;
  activeDelivery?: DeliveryCheckResult | null;
  layout?: "grid" | "list";
  eager?: boolean;
}

export function ProductPreviewCard({
  item,
  activeDelivery: deliveryOverride,
  layout = "grid",
  eager = false,
}: ProductPreviewCardProps) {
  const navigate = useNavigate();
  const { activeDelivery: contextDelivery } = useDelivery();
  const { user, wishlistIds, toggleWishlist } = useAuth();
  const { cart, addToCart, updateQuantity, removeItem } = useCart();
  const [savingWish, setSavingWish] = useState(false);
  const [addingQty, setAddingQty] = useState<number | null>(null);
  const [addedQty, setAddedQty] = useState<number | null>(null);
  const [addError, setAddError] = useState<string | null>(null);

  const activeDelivery =
    deliveryOverride !== undefined ? deliveryOverride : contextDelivery;

  const isFrozen = item.fulfilmentType === "LOCAL_FROZEN";
  const fallbackImg = isFrozen
    ? "/assets/placeholders/frozen-coldchain-view.svg"
    : "/assets/placeholders/packaging-spec-view.svg";
  const [imgSrc, setImgSrc] = useState(item.imageUrl || fallbackImg);

  useEffect(() => {
    setImgSrc(item.imageUrl || fallbackImg);
  }, [item.imageUrl, fallbackImg]);

  const isWishlisted = wishlistIds.includes(item.id);

  let frozenBlocked = false;
  if (activeDelivery && isFrozen && !activeDelivery.frozen.eligible) {
    frozenBlocked = true;
  }

  const canAddToCart =
    item.pricingStatus === "CONFIGURED" &&
    item.stockStatus === "IN_STOCK" &&
    !item.isTemporarilyUnavailable;

  const discountPct =
    item.promoPricePaise !== null &&
    item.retailPricePaise !== null &&
    item.retailPricePaise > 0 &&
    item.promoPricePaise < item.retailPricePaise
      ? Math.round(
          ((item.retailPricePaise - item.promoPricePaise) /
            item.retailPricePaise) *
            100,
        )
      : null;

  const slabs =
    item.bulkSlabs && item.bulkSlabs.length > 1 ? item.bulkSlabs.slice(0, 2) : [];

  const handleWishlistClick = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    setSavingWish(true);
    try {
      await toggleWishlist(item.id);
    } finally {
      setSavingWish(false);
    }
  };

  const handleAddQty = async (qtyToAdd: number) => {
    triggerHapticTap("medium");
    setAddError(null);
    setAddedQty(qtyToAdd);
    const hasWholesale =
      item.wholesalePricePaise !== null && item.wholesalePricePaise !== undefined;
    const optimisticUnit = hasWholesale
      ? (item.wholesalePromoPricePaise ?? item.wholesalePricePaise!)
      : (item.promoPricePaise ?? item.retailPricePaise ?? 0);

    try {
      await addToCart(item.id, qtyToAdd, false, {
        name: item.name,
        slug: item.slug,
        sku: item.sku,
        fulfilmentType: item.fulfilmentType,
        imageUrl: item.imageUrl,
        packSize: item.packSize,
        unit: item.unit,
        weightGrams: item.weightGrams,
        minOrderQty: item.minOrderQty,
        unitPricePaise: optimisticUnit,
        pricingTierApplied: hasWholesale ? "WHOLESALE" : "RETAIL",
        isSampleListing: item.isSampleListing,
      });
      window.setTimeout(() => {
        setAddedQty((prev) => (prev === qtyToAdd ? null : prev));
      }, 1700);
    } catch (err) {
      setAddedQty((prev) => (prev === qtyToAdd ? null : prev));
      setAddError(err instanceof Error ? err.message : "Could not add item");
    } finally {
      setAddingQty(null);
    }
  };

  const cartItem = cart ? getCartQuantityMap(cart).get(item.id) : undefined;
  const qtyInCart = cartItem?.quantity ?? 0;

  const handleStep = async (delta: number) => {
    triggerHapticTap("light");
    setAddError(null);
    const nextQty = qtyInCart + delta;
    try {
      if (delta < 0 && nextQty < item.minOrderQty) {
        await removeItem(item.id);
      } else {
        await updateQuantity(item.id, nextQty);
      }
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Could not update qty");
    }
  };

  const displayName = formatProductDisplayName(item.name);
  const displayPack = formatPackLabel(item.packSize);
  const bulkSlab = slabs.length > 1 ? slabs[slabs.length - 1] : undefined;
  const singleEffective = item.promoPricePaise ?? item.retailPricePaise;
  const lastSlabPrice = bulkSlab
    ? (bulkSlab.promoPricePaise ?? bulkSlab.unitPricePaise)
    : null;
  const bestBulkSavingsPct =
    lastSlabPrice !== null && singleEffective && singleEffective > 0
      ? Math.round(((singleEffective - lastSlabPrice) / singleEffective) * 100)
      : 0;
  const isCountPack = /\b(nos|pcs|pieces?|sachets?|wrap|bun|cup)\b/i.test(
    `${item.packSize} ${item.unit}`,
  );
  const showUnitRate =
    !isCountPack &&
    item.weightGrams >= 250 &&
    singleEffective !== null &&
    singleEffective > 0;
  const unitRatePaise = showUnitRate
    ? Math.round((singleEffective! * 1000) / item.weightGrams)
    : null;
  const unitRateLabel = /\b(litre|liter|\d+\s*l)\b/i.test(
    `${item.packSize} ${item.unit}`,
  )
    ? "L"
    : "kg";

  const isList = layout === "list";

  return (
    <article
      className={`card-3d group flex ${
        isList ? "flex-row items-stretch" : "flex-col"
      } overflow-hidden rounded-2xl border border-black/8 bg-white dark:border-white/10 dark:bg-[#111827] shadow-xs ${
        frozenBlocked ? "ring-1 ring-rose-300/80 dark:ring-rose-500/50" : ""
      }`}
    >
      {/* Grid View: Flush Pure-White Studio Packshot Stage with subtle top corner controls */}
      {!isList && (
        <div className="keep-light-photo relative aspect-square sm:aspect-[5/4] w-full shrink-0 overflow-hidden bg-white border-b border-black/[0.04] p-2.5 sm:p-3">
          {(discountPct !== null || bestBulkSavingsPct >= 2) && (
            <span
              className={`font-mono-tech absolute left-2 top-2 z-10 inline-flex items-center rounded-md px-1.5 py-0.5 text-[9px] font-extrabold shadow-2xs ${
                discountPct !== null
                  ? "bg-emerald-600 text-white"
                  : "bg-[#070A11] text-[#E5B842]"
              }`}
            >
              {discountPct !== null
                ? `-${discountPct}% OFF`
                : `BULK -${bestBulkSavingsPct}%`}
            </span>
          )}

          <button
            type="button"
            disabled={savingWish}
            onClick={() => void handleWishlistClick()}
            aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
            className={`tap-spring absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full border shadow-2xs cursor-pointer transition ${
              isWishlisted
                ? "border-rose-600 bg-rose-600 text-white"
                : "border-black/8 bg-white/95 text-[#737373] hover:text-rose-600"
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 ${isWishlisted ? "fill-current" : ""}`}
              aria-hidden="true"
            />
          </button>

          <Link to={`/products/${item.slug}`} className="block h-full w-full">
            <img
              src={imgSrc}
              alt={displayName}
              width={240}
              height={192}
              loading={eager ? "eager" : "lazy"}
              decoding="async"
              onError={() => {
                if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
              }}
              className="h-full w-full object-contain transition duration-500 ease-out group-hover:scale-[1.05]"
            />
          </Link>
        </div>
      )}

      {/* List View Studio Image Stage */}
      {isList && (
        <div className="keep-light-photo relative m-2.5 w-24 sm:w-32 shrink-0 overflow-hidden rounded-xl bg-white p-1.5 border border-black/[0.05]">
          <Link to={`/products/${item.slug}`} className="block h-full w-full">
            <img
              src={imgSrc}
              alt={displayName}
              width={240}
              height={192}
              loading={eager ? "eager" : "lazy"}
              decoding="async"
              onError={() => {
                if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
              }}
              className="h-full w-full object-contain transition duration-500 ease-out group-hover:scale-[1.05]"
            />
          </Link>
        </div>
      )}

      {/* Product Body */}
      <div
        className={`flex min-w-0 flex-1 flex-col justify-between gap-2 ${
          isList ? "py-2.5 pr-3 pl-1 sm:p-4" : "p-2.5 sm:p-3.5"
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#737373] dark:text-slate-400">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9px] font-extrabold ${
                  isFrozen
                    ? "bg-[#F0F9FF] text-[#0284C7] dark:bg-sky-950/60 dark:text-[#38BDF8]"
                    : "bg-[#FBF7EB] text-[#8F6B13] dark:bg-[#E5B842]/15 dark:text-[#E5B842]"
                }`}
              >
                {isFrozen ? (
                  <Snowflake className="h-2.5 w-2.5" aria-hidden="true" />
                ) : (
                  <Truck className="h-2.5 w-2.5" aria-hidden="true" />
                )}
                {isFrozen ? "50 KM" : "INDIA"}
              </span>
              <span className="truncate">
                {item.brandName || item.categoryName}
              </span>
            </div>

            {isList && (
              <button
                type="button"
                disabled={savingWish}
                onClick={() => void handleWishlistClick()}
                aria-label={
                  isWishlisted ? "Remove from wishlist" : "Save to wishlist"
                }
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full cursor-pointer ${
                  isWishlisted
                    ? "bg-rose-600 text-white"
                    : "text-[#737373] hover:text-rose-600 dark:text-slate-300"
                }`}
              >
                <Heart
                  className={`h-3.5 w-3.5 ${isWishlisted ? "fill-current" : ""}`}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>

          <Link to={`/products/${item.slug}`} className="block">
            <h3 className="font-display line-clamp-2 min-h-[2.2rem] sm:min-h-[2.45rem] text-[12.5px] sm:text-sm font-bold leading-snug text-[#171717] dark:text-[#F8FAFC] group-hover:text-[#B98D1E] dark:group-hover:text-[#E5B842] transition-colors">
              {displayName}
            </h3>
          </Link>

          <p className="font-mono-tech text-[10px] sm:text-[11px] font-medium text-[#737373] dark:text-slate-400 truncate">
            {displayPack || "\u00A0"}
            {unitRatePaise !== null && (
              <span className="text-[#94A3B8] dark:text-slate-400">
                {" "}
                · {formatPaiseToInr(unitRatePaise)}/{unitRateLabel}
              </span>
            )}
          </p>
        </div>

        <div className="space-y-1.5">
          {/* Approved Wholesale Tier Badge */}
          {item.wholesalePricePaise !== undefined && (
            <div className="flex items-center justify-between gap-1.5 rounded-lg bg-[#FBF7EB] dark:bg-[#E5B842]/15 px-2 py-1 text-[10.5px]">
              <span className="inline-flex items-center gap-1 font-bold text-[#070A11] dark:text-[#FDE68A]">
                <Building2 className="h-3 w-3 text-[#C59824] dark:text-[#E5B842]" />
                B2B
              </span>
              <span className="font-extrabold text-[#070A11] dark:text-white">
                {item.wholesalePricePaise !== null
                  ? formatPaiseToInr(
                      item.wholesalePromoPricePaise ?? item.wholesalePricePaise,
                    )
                  : "Quote"}
              </span>
            </div>
          )}

          {frozenBlocked && (
            <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
              Outside {activeDelivery?.origin.frozenRadiusKm ?? 50} km zone
            </p>
          )}

          {addError && (
            <p className="text-[10px] font-medium text-rose-600 dark:text-rose-400">
              {addError}
            </p>
          )}

          {/* Hyperpure-Style Compact Multi-Tier Slab Comparison Box */}
          {canAddToCart && bulkSlab && lastSlabPrice !== null && singleEffective !== null && (
            <button
              type="button"
              disabled={addingQty !== null}
              onClick={() => void handleAddQty(bulkSlab.minQty)}
              className="tap-spring grid w-full grid-cols-2 items-center gap-1 rounded-xl border border-[#E5B842]/35 bg-[#FBF7EB] dark:bg-[#E5B842]/12 p-1 text-left transition hover:border-[#E5B842] cursor-pointer"
            >
              <span className="rounded-lg bg-white/80 dark:bg-black/20 px-1.5 py-0.5 font-mono-tech text-[9.5px] font-semibold text-[#52525B] dark:text-slate-300 truncate">
                1+ {formatPaiseToInr(singleEffective)}
              </span>
              <span className="flex items-center justify-between gap-1 rounded-lg bg-[#070A11] dark:bg-[#E5B842] px-1.5 py-0.5 font-mono-tech text-[9.5px] font-extrabold text-[#E5B842] dark:text-[#070A11]">
                <span className="truncate">{bulkSlab.minQty}+ {formatPaiseToInr(lastSlabPrice)}</span>
                <span className="shrink-0">
                  {addedQty === bulkSlab.minQty
                    ? "✓"
                    : addingQty === bulkSlab.minQty
                      ? "…"
                      : `+${bulkSlab.minQty}`}
                </span>
              </span>
            </button>
          )}

          {/* Uniform Price + Quick-Commerce Add / Inline Stepper Row */}
          {canAddToCart && item.retailPricePaise !== null ? (
            <div className="flex items-center justify-between gap-1.5 pt-1">
              <div className="min-w-0">
                <div className="font-mono-tech text-sm sm:text-base font-bold text-[#070A11] dark:text-[#F8FAFC]">
                  {formatPaiseToInr(
                    item.promoPricePaise ?? item.retailPricePaise,
                  )}
                </div>
                {item.promoPricePaise !== null && (
                  <div className="text-[10.5px] text-[#737373] dark:text-slate-400 line-through">
                    {formatPaiseToInr(item.retailPricePaise)}
                  </div>
                )}
              </div>

              {qtyInCart > 0 ? (
                <div
                  role="group"
                  aria-label={`Quantity in cart for ${displayName}`}
                  className="inline-flex h-8 sm:h-9 shrink-0 items-center overflow-hidden rounded-full bg-[#070A11] text-white shadow-xs dark:bg-[#E5B842] dark:text-[#070A11]"
                >
                  <button
                    type="button"
                    disabled={addingQty !== null}
                    onClick={() => void handleStep(-1)}
                    aria-label={`Decrease quantity for ${displayName}`}
                    className="tap-spring inline-flex h-full w-7 sm:w-8 items-center justify-center hover:bg-white/15 dark:hover:bg-black/10 cursor-pointer"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="font-mono-tech min-w-[1.35rem] text-center text-xs font-extrabold">
                    {qtyInCart}
                  </span>
                  <button
                    type="button"
                    disabled={addingQty !== null}
                    onClick={() => void handleStep(1)}
                    aria-label={`Increase quantity for ${displayName}`}
                    className="tap-spring inline-flex h-full w-7 sm:w-8 items-center justify-center hover:bg-white/15 dark:hover:bg-black/10 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={addingQty !== null}
                  onClick={() => void handleAddQty(item.minOrderQty)}
                  className="tap-spring inline-flex h-8 sm:h-9 shrink-0 items-center justify-center gap-1 rounded-full bg-[#070A11] px-3.5 text-[11px] font-extrabold text-[#E5B842] hover:bg-[#192030] dark:bg-[#E5B842] dark:text-[#070A11] dark:hover:bg-[#f0c75a] disabled:opacity-50 cursor-pointer"
                >
                  {addedQty === item.minOrderQty ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Added</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      <span>
                        {addingQty === item.minOrderQty
                          ? "..."
                          : item.minOrderQty > 1
                            ? `Add ${item.minOrderQty}`
                            : "Add"}
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] font-semibold text-[#737373] dark:text-slate-400">
                {item.isTemporarilyUnavailable
                  ? "Unavailable"
                  : item.stockStatus === "OUT_OF_STOCK"
                    ? "Out of Stock"
                    : "Trade Quote"}
              </span>
              <Link
                to={`/products/${item.slug}`}
                className="tap-spring inline-flex h-8 shrink-0 items-center justify-center rounded-full bg-[#F4F4F2] px-3 text-[11px] font-bold text-[#171717] hover:bg-[#070A11] hover:text-white dark:bg-white/10 dark:text-[#F8FAFC] dark:hover:bg-[#E5B842] dark:hover:text-[#070A11]"
              >
                View
              </Link>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
