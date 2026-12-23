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
    setAddingQty(qtyToAdd);
    setAddError(null);
    try {
      await addToCart(item.id, qtyToAdd, true);
      setAddedQty(qtyToAdd);
      window.setTimeout(() => {
        setAddedQty((prev) => (prev === qtyToAdd ? null : prev));
      }, 1700);
    } catch (err) {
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

  return (
    <article
      className={`card-3d group flex ${
        layout === "list" ? "flex-row items-stretch" : "flex-col"
      } overflow-hidden rounded-2xl border bg-white ${
        frozenBlocked
          ? "border-rose-200/90 hover:border-rose-300"
          : "border-[#EAE9E4] hover:border-[#070A11]/35"
      }`}
    >
      {/* Square 1:1 Studio Image Frame (Always Keep White Studio BG in Dark Mode) */}
      <div
        className={`keep-light-photo relative shrink-0 overflow-hidden bg-gradient-to-b from-white via-white to-[#FAF9F6] ${
          layout === "list"
            ? "w-28 sm:w-40 border-r border-[#F2F1EC] p-2.5 sm:p-4"
            : "aspect-square w-full px-2.5 pt-8 pb-2.5 sm:px-4 sm:pt-10 sm:pb-4 border-b border-[#F2F1EC]"
        }`}
      >
        <Link to={`/products/${item.slug}`} className="block h-full w-full">
          <img
            src={imgSrc}
            alt={item.name}
            loading="lazy"
            onError={() => {
              if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
            }}
            className="h-full w-full object-contain transition duration-500 ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.06]"
          />
        </Link>

        {/* Top-left floating pills */}
        <div className="pointer-events-none absolute left-2 top-2 sm:left-2.5 sm:top-2.5 flex flex-col gap-1">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] sm:text-[10px] font-bold tracking-wide shadow-2xs backdrop-blur-xs ${
              isFrozen
                ? "bg-[#F0F9FF]/95 text-[#0284C7] ring-1 ring-[#38BDF8]/40"
                : "bg-[#FBF7EB]/95 text-[#8F6B13] ring-1 ring-[#E5B842]/50"
            }`}
          >
            {isFrozen ? (
              <Snowflake className="h-2.5 w-2.5" aria-hidden="true" />
            ) : (
              <Truck className="h-2.5 w-2.5" aria-hidden="true" />
            )}
            {isFrozen ? "50 km Frozen" : "Pan-India"}
          </span>
          {discountPct !== null && (
            <span className="inline-flex w-fit items-center gap-0.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[9.5px] font-extrabold text-white shadow-xs">
              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
              {discountPct}% OFF
            </span>
          )}
          {discountPct === null && bestBulkSavingsPct >= 2 && (
            <span className="inline-flex w-fit items-center gap-0.5 rounded-full bg-[#070A11] px-2 py-0.5 text-[9.5px] font-extrabold text-[#E5B842] shadow-xs">
              Save {bestBulkSavingsPct}% Bulk
            </span>
          )}
        </div>

        {/* Top-right tactile wishlist heart */}
        <button
          type="button"
          disabled={savingWish}
          onClick={() => void handleWishlistClick()}
          aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
          className={`tap-spring absolute right-2 top-2 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full cursor-pointer shadow-2xs ${
            isWishlisted
              ? "bg-rose-600 text-white"
              : "bg-white/95 text-[#737373] ring-1 ring-[#EAE9E4] hover:text-rose-600"
          }`}
        >
          <Heart
            className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${isWishlisted ? "fill-current" : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Product Body */}
      <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-4 gap-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#737373]">
            <span className="truncate">
              {item.brandName || item.categoryName}
            </span>
            {item.stockStatus === "IN_STOCK" && (
              <span className="shrink-0 text-[9.5px] font-extrabold text-emerald-700">
                IN STOCK
              </span>
            )}
          </div>

          <Link to={`/products/${item.slug}`} className="block">
            <h3 className="line-clamp-2 h-[2.15rem] sm:h-[2.5rem] overflow-hidden text-xs sm:text-sm font-bold leading-snug text-[#171717] group-hover:text-[#B98916] transition-colors">
              {item.name}
            </h3>
          </Link>

          <p className="text-[10.5px] sm:text-xs font-medium text-[#737373] truncate">
            {item.packSize} · Min {item.minOrderQty} {item.unit}
          </p>
        </div>

        <div className="space-y-2 pt-0.5">
          {/* Nyork-style Bulk Quantity Quick-Add Slabs */}
          {canAddToCart && slabs.length > 1 && (
            <div className="space-y-1.5">
              {slabs.map((slab) => {
                const effPaise = slab.promoPricePaise ?? slab.unitPricePaise;
                const isJustAdded = addedQty === slab.minQty;
                const isWorking = addingQty === slab.minQty;
                return (
                  <div
                    key={slab.minQty}
                    className={`flex items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5 text-[10.5px] sm:text-[11px] transition-colors ${
                      slab.minQty > 1
                        ? "border-[#F3D8D0] bg-[#FFF8F6]"
                        : "border-[#EAE9E4] bg-[#FAF9F6]"
                    }`}
                  >
                    <div className="min-w-0 leading-tight">
                      <div className="font-bold text-[#171717] truncate">
                        {formatPaiseToInr(effPaise)} for {slab.minQty}+
                      </div>
                      <div className="text-[9.5px] text-[#737373]">
                        {formatPaiseToInr(effPaise)} / {item.unit.toLowerCase()}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={addingQty !== null}
                      onClick={() => void handleAddQty(slab.minQty)}
                      className="tap-spring shrink-0 rounded-lg border border-[#F0B8AC] bg-white px-2 py-1 text-[10px] sm:text-[11px] font-extrabold text-[#C83E2B] hover:border-[#070A11] hover:bg-[#070A11] hover:text-[#E5B842] dark:border-rose-400/35 dark:bg-[#070A11] dark:text-[#FCA5A5] dark:hover:bg-[#E5B842] dark:hover:text-[#070A11] disabled:opacity-50 cursor-pointer"
                    >
                      {isJustAdded
                        ? "✓ Added"
                        : isWorking
                          ? "..."
                          : `Add ${slab.minQty}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Approved Wholesale Tier Box (hidden unless approved B2B) */}
          {item.wholesalePricePaise !== undefined && (
            <div className="flex items-center justify-between gap-1.5 rounded-lg border border-[#E5B842]/75 bg-[#FBF7EB] px-2.5 py-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 font-bold text-[#070A11]">
                <Building2 className="h-3 w-3 text-[#C59824]" />
                B2B Rate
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
            <p className="text-[10.5px] font-semibold text-rose-600">
              Outside {activeDelivery?.origin.frozenRadiusKm ?? 50} km delivery
              zone
            </p>
          )}

          {addError && (
            <p className="text-[10.5px] font-medium text-rose-600">
              {addError}
            </p>
          )}

          {/* Bottom Price + Primary CTA */}
          {canAddToCart && item.retailPricePaise !== null ? (
            <div className="flex items-center justify-between gap-1.5 border-t border-[#F2F1EC] pt-2">
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-extrabold text-[#070A11]">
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
                className="tap-spring inline-flex min-h-[38px] sm:min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#070A11] px-3 sm:px-3.5 py-2 text-[11px] sm:text-xs font-extrabold text-white hover:bg-[#192030] dark:bg-[#E5B842] dark:text-[#070A11] dark:hover:bg-[#f0c75a] disabled:opacity-50 cursor-pointer shadow-xs"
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
            <div className="flex items-center justify-between gap-2 border-t border-[#F2F1EC] pt-2">
              <span className="text-[11px] font-semibold text-[#737373]">
                {item.isTemporarilyUnavailable
                  ? "Unavailable"
                  : item.stockStatus === "OUT_OF_STOCK"
                    ? "Out of Stock"
                    : "Trade Quote"}
              </span>
              <Link
                to={`/products/${item.slug}`}
                className="tap-spring inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-xl border border-[#E2E1DC] bg-[#F7F7F5] px-3 py-1.5 text-xs font-bold text-[#171717] hover:border-[#070A11] hover:bg-white"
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
