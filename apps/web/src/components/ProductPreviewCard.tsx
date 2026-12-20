import { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Building2,
  Check,
  Heart,
  ShoppingBag,
  Snowflake,
  Truck,
} from "lucide-react";
import type { CatalogPreviewItem, DeliveryCheckResult } from "@rais/shared";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useDelivery } from "../context/DeliveryContext";
import { formatPaiseToInr } from "../lib/api";

interface ProductPreviewCardProps {
  item: CatalogPreviewItem;
  activeDelivery?: DeliveryCheckResult | null;
}

export function ProductPreviewCard({
  item,
  activeDelivery: deliveryOverride,
}: ProductPreviewCardProps) {
  const navigate = useNavigate();
  const { activeDelivery: contextDelivery } = useDelivery();
  const { user, wishlistIds, toggleWishlist } = useAuth();
  const { addToCart } = useCart();
  const [savingWish, setSavingWish] = useState(false);
  const [addingCart, setAddingCart] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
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

  const handleAddToCart = async () => {
    setAddingCart(true);
    setAddError(null);
    try {
      await addToCart(item.id, item.minOrderQty, true);
      setAddedFeedback(true);
      window.setTimeout(() => setAddedFeedback(false), 1800);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Could not add item");
    } finally {
      setAddingCart(false);
    }
  };

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-xl border bg-white transition-all duration-200 hover:shadow-md ${
        frozenBlocked
          ? "border-rose-200/80 hover:border-rose-300"
          : "border-[#EAE9E4] hover:border-[#070A11]/35"
      }`}
    >
      {/* Square 1:1 Image Frame */}
      <div className="relative aspect-square w-full overflow-hidden bg-white px-3 pt-9 pb-3 sm:px-4 sm:pt-10 sm:pb-4 border-b border-[#F2F1EC]">
        <Link to={`/products/${item.slug}`} className="block h-full w-full">
          <img
            src={imgSrc}
            alt={item.name}
            loading="lazy"
            onError={() => {
              if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
            }}
            className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.04]"
          />
        </Link>

        {/* Top-left badge */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-1">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide ${
              isFrozen
                ? "bg-[#F0F9FF] text-[#0284C7] ring-1 ring-[#38BDF8]/35"
                : "bg-[#FBF7EB] text-[#8F6B13] ring-1 ring-[#E5B842]/45"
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
            <span className="inline-flex w-fit rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
              {discountPct}% OFF
            </span>
          )}
        </div>

        {/* Top-right wishlist button */}
        <button
          type="button"
          disabled={savingWish}
          onClick={() => void handleWishlistClick()}
          aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
          className={`absolute right-2 top-2 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full transition cursor-pointer ${
            isWishlisted
              ? "bg-rose-600 text-white shadow-xs"
              : "bg-[#F7F7F5]/95 text-[#737373] hover:bg-white hover:text-rose-600"
          }`}
        >
          <Heart
            className={`h-4 w-4 ${isWishlisted ? "fill-current" : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Product Info */}
      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4 gap-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
            <span className="truncate">
              {item.brandName || item.categoryName}
            </span>
            {item.stockStatus === "IN_STOCK" && (
              <span className="shrink-0 text-[10px] font-bold text-emerald-700">
                IN STOCK
              </span>
            )}
          </div>

          <Link to={`/products/${item.slug}`} className="block">
            <h3 className="line-clamp-2 h-[2.0625rem] sm:h-[2.45rem] overflow-hidden text-xs sm:text-sm font-semibold leading-snug text-[#171717] group-hover:text-[#C59824] transition-colors">
              {item.name}
            </h3>
          </Link>

          <p className="text-[11px] sm:text-xs text-[#737373] truncate">
            {item.packSize} · Min {item.minOrderQty} {item.unit}
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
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
            <p className="text-[11px] font-medium text-rose-600">
              Outside {activeDelivery?.origin.frozenRadiusKm ?? 50} km delivery
              zone
            </p>
          )}

          {addError && (
            <p className="text-[11px] font-medium text-rose-600">{addError}</p>
          )}

          {/* Price + Add Control */}
          {canAddToCart && item.retailPricePaise !== null ? (
            <div className="flex items-center justify-between gap-2 border-t border-[#F2F1EC] pt-2.5">
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-extrabold text-[#171717]">
                  {formatPaiseToInr(
                    item.promoPricePaise ?? item.retailPricePaise,
                  )}
                </div>
                {item.promoPricePaise !== null && (
                  <div className="text-[11px] text-[#737373] line-through">
                    {formatPaiseToInr(item.retailPricePaise)}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={addingCart}
                onClick={() => void handleAddToCart()}
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#070A11] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1b2232] disabled:opacity-50 transition cursor-pointer"
              >
                {addedFeedback ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#E5B842]" />
                    <span>Added</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-3.5 w-3.5 text-[#E5B842]" />
                    <span>{addingCart ? "..." : "Add"}</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 border-t border-[#F2F1EC] pt-2.5">
              <span className="text-[11px] font-semibold text-[#737373]">
                {item.isTemporarilyUnavailable
                  ? "Unavailable"
                  : item.stockStatus === "OUT_OF_STOCK"
                    ? "Out of Stock"
                    : "Trade Quote"}
              </span>
              <Link
                to={`/products/${item.slug}`}
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-[#E2E1DC] bg-[#F7F7F5] px-3.5 py-2 text-xs font-semibold text-[#171717] hover:border-[#070A11] hover:bg-white transition"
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
