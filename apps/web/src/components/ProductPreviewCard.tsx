import { Link } from "react-router";
import {
  ArrowRight,
  Lock,
  Package,
  Snowflake,
  Truck,
  XCircle,
} from "lucide-react";
import type { CatalogPreviewItem, DeliveryCheckResult } from "@rais/shared";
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
  const { activeDelivery: contextDelivery } = useDelivery();
  const activeDelivery =
    deliveryOverride !== undefined ? deliveryOverride : contextDelivery;

  const isFrozen = item.fulfilmentType === "LOCAL_FROZEN";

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

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition hover:shadow-md ${
        deliveryBlocked
          ? "border-rose-200 bg-rose-50/20"
          : "border-slate-200 hover:border-[#E5B842]/80"
      }`}
    >
      <Link
        to={`/products/${item.slug}`}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#070A11] block"
      >
        {item.imageUrl && (
          <img
            src={item.imageUrl}
            alt={item.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        )}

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
            {isFrozen ? "Frozen · 50 km" : "Packaging · India"}
          </span>
          {item.isSampleListing && (
            <span className="inline-flex items-center rounded-full bg-amber-100/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-950">
              Sample Listing
            </span>
          )}
        </div>
      </Link>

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
            {item.cartonQuantity && (
              <span className="rounded-lg bg-slate-100 px-2.5 py-1">
                Carton: {item.cartonQuantity}
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3">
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
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">
                <Lock className="h-3 w-3" aria-hidden="true" />
                B2B Tier
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
              <div className="font-semibold">
                Price &amp; stock pending RAIS Admin entry
              </div>
              <div className="mt-0.5 text-[11px] text-amber-900/80">
                Placeholder preview — real SKU prices are never invented.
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

          <Link
            to={`/products/${item.slug}`}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#070A11] px-3.5 py-2.5 text-xs font-bold text-[#E5B842] hover:bg-slate-900 transition"
          >
            View Specifications &amp; Delivery
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
