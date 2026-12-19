import { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  Building2,
  Check,
  Heart,
  Lock,
  Package,
  ShoppingCart,
  Snowflake,
  Truck,
  XCircle,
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

  let deliveryNote = isFrozen
    ? "Local cold-chain only (within 50 km of Rayachoty)"
    : "Nationwide courier dispatch across India";
  let deliveryBlocked = false;

  if (activeDelivery) {
    if (isFrozen) {
      if (activeDelivery.frozen.eligible) {
        deliveryNote = `Eligible for ${activeDelivery.location?.city ?? activeDelivery.pincode} (${activeDelivery.distanceKm?.toFixed(1)} km)`;
      } else {
        deliveryBlocked = true;
        deliveryNote =
          activeDelivery.frozen.status === "TEMPORARILY_PAUSED"
            ? "Frozen dispatch paused by Admin"
            : activeDelivery.distanceKm !== null
              ? `Unavailable for ${activeDelivery.pincode} (${activeDelivery.distanceKm.toFixed(1)} km > 50 km)`
              : `Coordinates needed for ${activeDelivery.pincode}`;
      }
    } else {
      if (activeDelivery.packaging.serviceable) {
        deliveryNote = `Ships to ${activeDelivery.location?.city ?? activeDelivery.pincode} (${activeDelivery.packaging.estimatedDeliveryText})`;
      } else {
        deliveryBlocked = true;
        deliveryNote = `PIN ${activeDelivery.pincode} unverified in courier table`;
      }
    }
  }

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

  const canAddToCart =
    item.pricingStatus === "CONFIGURED" &&
    item.stockStatus === "IN_STOCK" &&
    !item.isTemporarilyUnavailable;

  const handleAddToCart = async () => {
    setAddingCart(true);
    setAddError(null);
    try {
      await addToCart(item.id, item.minOrderQty);
      setAddedFeedback(true);
      window.setTimeout(() => setAddedFeedback(false), 2000);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Could not add to cart");
    } finally {
      setAddingCart(false);
    }
  };

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition hover:shadow-md ${
        deliveryBlocked
          ? "border-rose-200 bg-rose-50/20"
          : "border-slate-200 hover:border-[#E5B842]/80"
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <Link to={`/products/${item.slug}`} className="block h-full w-full">
          <img
            src={imgSrc}
            alt={item.name}
            loading="lazy"
            onError={() => {
              if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
            }}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
              isFrozen
                ? "bg-[#070A11]/90 text-[#38BDF8] ring-1 ring-[#38BDF8]/50"
                : "bg-[#070A11]/90 text-[#E5B842] ring-1 ring-[#E5B842]/50"
            }`}
          >
            {isFrozen ? (
              <Snowflake className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Truck className="h-3 w-3" aria-hidden="true" />
            )}
            {isFrozen ? "Frozen · 50 km" : "Courier · India"}
          </span>
          {item.isSampleListing && (
            <span className="inline-flex items-center rounded-full bg-amber-100/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-950">
              Sample Listing
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={savingWish}
          onClick={handleWishlistClick}
          aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
          className={`absolute right-3 top-3 rounded-full p-2 shadow-sm transition cursor-pointer ${
            isWishlisted
              ? "bg-rose-600 text-white"
              : "bg-white/90 text-slate-700 hover:bg-white hover:text-rose-600"
          }`}
        >
          <Heart
            className={`h-4 w-4 ${isWishlisted ? "fill-current" : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <Link
              to={`/categories/${item.categorySlug}`}
              className="hover:text-[#070A11] hover:underline truncate"
            >
              {item.categoryName}
            </Link>
            <span className="shrink-0">{item.sku}</span>
          </div>

          <Link to={`/products/${item.slug}`} className="block">
            <h3 className="mt-1.5 text-base font-bold leading-snug text-[#070A11] group-hover:text-[#C59824] transition-colors">
              {item.name}
            </h3>
          </Link>

          {item.brandName && (
            <div className="mt-1 text-[11px] font-medium text-slate-500">
              Brand: {item.brandName}
            </div>
          )}

          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 line-clamp-2">
            {item.shortDescription}
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium text-slate-700">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1">
              Pack: {item.packSize}
            </span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1">
              MOQ: {item.minOrderQty} {item.unit}
            </span>
          </div>
        </div>

        <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3">
          {/* Role-gated Wholesale Pricing Display (when approved & present) */}
          {item.wholesalePricePaise !== undefined && (
            <div className="rounded-xl border border-[#E5B842] bg-amber-50/70 px-3 py-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-bold text-[#070A11]">
                  <Building2 className="h-3.5 w-3.5 text-[#C59824]" />
                  Wholesale Rate
                </span>
                <span className="font-extrabold text-[#070A11]">
                  {item.wholesalePricePaise !== null
                    ? formatPaiseToInr(
                        item.wholesalePromoPricePaise ?? item.wholesalePricePaise,
                      )
                    : "Quote / Admin Pending"}
                </span>
              </div>
            </div>
          )}

          {item.pricingStatus === "CONFIGURED" &&
          item.retailPricePaise !== null ? (
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium text-slate-500">
                  Retail Price
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-extrabold text-[#070A11]">
                    {formatPaiseToInr(
                      item.promoPricePaise ?? item.retailPricePaise,
                    )}
                  </span>
                  {item.promoPricePaise !== null && (
                    <span className="text-xs text-slate-400 line-through">
                      {formatPaiseToInr(item.retailPricePaise)}
                    </span>
                  )}
                </div>
              </div>
              {item.wholesalePricePaise === undefined && (
                <Link
                  to="/wholesale"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-amber-50"
                >
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  B2B Tier
                </Link>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
              <div className="font-semibold">
                {item.isSampleListing
                  ? "Price & stock pending RAIS Admin entry"
                  : "Ready stock at Rayachoty depot · Price pending Admin"}
              </div>
              <div className="mt-0.5 text-[11px] text-amber-900/80">
                {item.isSampleListing
                  ? "Placeholder preview — real SKU prices are never invented."
                  : "Call 9347453135 or apply for B2B wholesale pricing."}
              </div>
            </div>
          )}

          <div
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium ${
              deliveryBlocked
                ? "bg-rose-100/80 text-rose-900"
                : isFrozen
                  ? "bg-sky-50 text-sky-900"
                  : "bg-slate-100 text-slate-700"
            }`}
          >
            {deliveryBlocked ? (
              <XCircle
                className="h-3.5 w-3.5 shrink-0 text-rose-600"
                aria-hidden="true"
              />
            ) : isFrozen ? (
              <Snowflake
                className="h-3.5 w-3.5 shrink-0 text-[#0284C7]"
                aria-hidden="true"
              />
            ) : (
              <Package
                className="h-3.5 w-3.5 shrink-0 text-[#C59824]"
                aria-hidden="true"
              />
            )}
            <span>{deliveryNote}</span>
          </div>

          {addError && (
            <div className="text-[11px] font-semibold text-rose-700">
              {addError}
            </div>
          )}

          {canAddToCart ? (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={addingCart}
                onClick={handleAddToCart}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#070A11] px-3 py-2.5 text-xs font-bold text-[#E5B842] hover:bg-slate-900 disabled:opacity-50 transition cursor-pointer"
              >
                {addedFeedback ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Added
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-3.5 w-3.5" />
                    {addingCart ? "Adding..." : "Add to Cart"}
                  </>
                )}
              </button>
              <Link
                to={`/products/${item.slug}`}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-[#070A11] hover:bg-slate-50"
              >
                Details
              </Link>
            </div>
          ) : (
            <Link
              to={`/products/${item.slug}`}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#070A11] px-3.5 py-2.5 text-xs font-bold text-[#E5B842] hover:bg-slate-900 transition"
            >
              View Specifications &amp; Delivery
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
