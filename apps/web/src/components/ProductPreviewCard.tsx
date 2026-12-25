import { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Building2,
  Check,
  Heart,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Truck,
} from "lucide-react";
import type { CatalogPreviewItem, DeliveryCheckResult } from "@rais/shared";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useDelivery } from "../context/DeliveryContext";
import { formatPaiseToInr } from "../lib/api";
import { triggerHapticTap } from "../lib/haptics";

interface ProductPreviewCardProps {
  item: CatalogPreviewItem;
  activeDelivery?: DeliveryCheckResult | null;
  layout?: "grid" | "list";
}

export function ProductPreviewCard({
  item,
  activeDelivery: deliveryOverride,
  layout = "grid",
}: ProductPreviewCardProps) {
  const navigate = useNavigate();
  const { activeDelivery: contextDelivery } = useDelivery();
  const { user, wishlistIds, toggleWishlist } = useAuth();
  const { addToCart } = useCart();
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
      await addToCart(item.id, qtyToAdd, true, {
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

  const singleEffective = item.promoPricePaise ?? item.retailPricePaise;
  const lastSlab = slabs.length > 1 ? slabs[slabs.length - 1] : undefined;
  const lastSlabPrice = lastSlab
    ? (lastSlab.promoPricePaise ?? lastSlab.unitPricePaise)
    : null;
  const bestBulkSavingsPct =
    lastSlabPrice !== null && singleEffective && singleEffective > 0
      ? Math.round(((singleEffective - lastSlabPrice) / singleEffective) * 100)
      : 0;

  const isList = layout === "list";

  return (
    <article
      className={`card-3d group flex ${
        isList ? "flex-row items-stretch" : "flex-col"
      } overflow-hidden rounded-2xl border border-black/5 bg-white shadow-xs ${
        frozenBlocked ? "ring-1 ring-rose-300/70" : ""
      }`}
    >
      {/* Sculpted Studio Plinth — seamless melt for product photography */}
      <div
        className={`studio-plinth keep-light-photo relative shrink-0 overflow-hidden ${
          isList
            ? "m-2.5 w-24 sm:w-32 rounded-xl p-2"
            : "m-2 mb-0 aspect-[5/4] rounded-xl p-2.5 sm:p-3.5"
        }`}
      >
        <Link to={`/products/${item.slug}`} className="block h-full w-full">
          <img
            src={imgSrc}
            alt={item.name}
            width={240}
            height={192}
            loading="lazy"
            decoding="async"
            onError={() => {
              if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
            }}
            className="h-full w-full object-contain transition duration-500 ease-out group-hover:scale-[1.05]"
          />
        </Link>

        {/* Grid View: Max ONE crisp top-left pill + Heart top-right */}
        {!isList && (
          <>
            <div className="pointer-events-none absolute left-2 top-2">
              {discountPct !== null ? (
                <span className="font-mono-tech inline-flex items-center gap-0.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[9.5px] font-bold text-white shadow-xs">
                  -{discountPct}%
                </span>
              ) : bestBulkSavingsPct >= 2 ? (
                <span className="font-mono-tech inline-flex items-center gap-0.5 rounded-full bg-[#070A11] px-2 py-0.5 text-[9.5px] font-bold text-[#E5B842] shadow-xs">
                  BULK -{bestBulkSavingsPct}%
                </span>
              ) : (
                <span
                  className={`font-mono-tech inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold backdrop-blur-xs ${
                    isFrozen
                      ? "bg-[#070A11]/85 text-[#38BDF8]"
                      : "bg-[#070A11]/85 text-[#E5B842]"
                  }`}
                >
                  {isFrozen ? (
                    <Snowflake className="h-2.5 w-2.5" aria-hidden="true" />
                  ) : (
                    <Truck className="h-2.5 w-2.5" aria-hidden="true" />
                  )}
                  {isFrozen ? "50 KM" : "INDIA"}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={savingWish}
              onClick={() => void handleWishlistClick()}
              aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
              className={`tap-spring absolute right-2 top-2 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full cursor-pointer shadow-2xs ${
                isWishlisted
                  ? "bg-rose-600 text-white"
                  : "bg-white/95 text-[#737373] hover:text-rose-600"
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${isWishlisted ? "fill-current" : ""}`}
                aria-hidden="true"
              />
            </button>
          </>
        )}
      </div>

      {/* Product Body */}
      <div
        className={`flex min-w-0 flex-1 flex-col justify-between gap-2 ${
          isList ? "py-2.5 pr-3 pl-1 sm:p-4" : "p-2.5 sm:p-3.5"
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#737373]">
            <div className="flex items-center gap-1.5 min-w-0">
              {isList && (
                <span
                  className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                    isFrozen
                      ? "bg-[#F0F9FF] text-[#0284C7]"
                      : "bg-[#FBF7EB] text-[#8F6B13]"
                  }`}
                >
                  {isFrozen ? "50 km" : "Pan-India"}
                </span>
              )}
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
                    : "text-[#737373] hover:text-rose-600"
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
            <h3 className="font-display line-clamp-2 text-[12.5px] sm:text-sm font-bold leading-snug text-[#171717] group-hover:text-[#E5B842] transition-colors">
              {item.name}
            </h3>
          </Link>

          <p className="font-mono-tech text-[10px] sm:text-[11px] font-medium text-[#737373] truncate">
            {item.packSize}
          </p>
        </div>

        <div className="space-y-1.5">
          {/* Approved Wholesale Tier Badge */}
          {item.wholesalePricePaise !== undefined && (
            <div className="flex items-center justify-between gap-1.5 rounded-lg bg-[#FBF7EB] px-2 py-1 text-[10.5px]">
              <span className="inline-flex items-center gap-1 font-bold text-[#070A11]">
                <Building2 className="h-3 w-3 text-[#C59824]" />
                B2B
              </span>
              <span className="font-extrabold text-[#070A11]">
                {item.wholesalePricePaise !== null
                  ? formatPaiseToInr(
                      item.wholesalePromoPricePaise ?? item.wholesalePricePaise,
                    )
                  : "Quote"}
              </span>
            </div>
          )}

          {frozenBlocked && (
            <p className="text-[10px] font-semibold text-rose-600">
              Outside {activeDelivery?.origin.frozenRadiusKm ?? 50} km zone
            </p>
          )}

          {addError && (
            <p className="text-[10px] font-medium text-rose-600">{addError}</p>
          )}

          {/* Clean Single Action Surface: Multi-Slab Selector OR Simple Price + Add */}
          {canAddToCart && slabs.length > 1 ? (
            <div className="space-y-1 rounded-xl bg-[#F7F7F5] p-1.5">
              {slabs.map((slab) => {
                const effPaise = slab.promoPricePaise ?? slab.unitPricePaise;
                const isJustAdded = addedQty === slab.minQty;
                const isWorking = addingQty === slab.minQty;
                return (
                  <div
                    key={slab.minQty}
                    className="flex items-center justify-between gap-1.5 rounded-lg px-1.5 py-0.5 text-[11px]"
                  >
                    <div className="min-w-0 leading-tight">
                      <span className="font-mono-tech font-bold text-[#070A11]">
                        {formatPaiseToInr(effPaise)}
                      </span>{" "}
                      <span className="font-mono-tech text-[10px] font-medium text-[#737373]">
                        · {slab.minQty}+
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={addingQty !== null}
                      onClick={() => void handleAddQty(slab.minQty)}
                      className={`tap-spring shrink-0 rounded-lg px-2.5 py-1 text-[10.5px] font-extrabold cursor-pointer transition ${
                        isJustAdded
                          ? "bg-emerald-600 text-white"
                          : slab.minQty > 1
                            ? "bg-[#070A11] text-[#E5B842] hover:bg-slate-800 dark:bg-[#E5B842] dark:text-[#070A11]"
                            : "bg-white text-[#171717] shadow-2xs hover:bg-[#070A11] hover:text-white dark:bg-[#101722] dark:text-[#F8FAFC]"
                      }`}
                    >
                      {isJustAdded ? "✓" : isWorking ? "..." : `Add ${slab.minQty}`}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : canAddToCart && item.retailPricePaise !== null ? (
            <div className="flex items-center justify-between gap-1.5 pt-1">
              <div className="min-w-0">
                <div className="font-mono-tech text-sm sm:text-base font-bold text-[#070A11]">
                  {formatPaiseToInr(
                    item.promoPricePaise ?? item.retailPricePaise,
                  )}
                </div>
                {item.promoPricePaise !== null && (
                  <div className="text-[10.5px] text-[#737373] line-through">
                    {formatPaiseToInr(item.retailPricePaise)}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={addingQty !== null}
                onClick={() => void handleAddQty(item.minOrderQty)}
                className="tap-spring inline-flex h-8 sm:h-9 shrink-0 items-center justify-center gap-1 rounded-full bg-[#070A11] px-3.5 text-[11px] font-extrabold text-white hover:bg-[#192030] dark:bg-[#E5B842] dark:text-[#070A11] dark:hover:bg-[#f0c75a] disabled:opacity-50 cursor-pointer"
              >
                {addedQty === item.minOrderQty ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#E5B842] dark:text-[#070A11]" />
                    <span>Added</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-3.5 w-3.5 text-[#E5B842] dark:text-[#070A11]" />
                    <span>
                      {addingQty === item.minOrderQty ? "..." : "Add"}
                    </span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] font-semibold text-[#737373]">
                {item.isTemporarilyUnavailable
                  ? "Unavailable"
                  : item.stockStatus === "OUT_OF_STOCK"
                    ? "Out of Stock"
                    : "Trade Quote"}
              </span>
              <Link
                to={`/products/${item.slug}`}
                className="tap-spring inline-flex h-8 shrink-0 items-center justify-center rounded-full bg-[#F7F7F5] px-3 text-[11px] font-bold text-[#171717] hover:bg-[#070A11] hover:text-white"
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
