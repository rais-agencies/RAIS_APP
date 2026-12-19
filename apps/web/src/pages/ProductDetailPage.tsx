import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Heart,
  Lock,
  MapPin,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  Snowflake,
  Truck,
  XCircle,
} from "lucide-react";
import type { ProductDetail } from "@rais/shared";
import { ProductPreviewCard } from "../components/ProductPreviewCard";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useDelivery } from "../context/DeliveryContext";
import { fetchProductDetail, formatPaiseToInr } from "../lib/api";

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { activeDelivery, setPinModalOpen } = useDelivery();
  const { user, wishlistIds, toggleWishlist } = useAuth();
  const { addToCart } = useCart();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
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

    fetchProductDetail(slug, controller.signal)
      .then((detail) => {
        setProduct(detail);
        setQuantity(Math.max(detail.minOrderQty, 1));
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
  }, [slug, user?.wholesaleApproved]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded-xl bg-slate-200" />
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6 h-96 animate-pulse rounded-3xl bg-slate-200" />
          <div className="lg:col-span-6 h-96 animate-pulse rounded-3xl bg-slate-200" />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center space-y-3">
        <AlertCircle className="mx-auto h-10 w-10 text-rose-600" />
        <h1 className="text-xl font-bold text-[#070A11]">
          {error ?? "Product not found"}
        </h1>
        <p className="text-sm text-slate-600">
          The requested item may be deactivated or moved.
        </p>
        <Link
          to="/catalog"
          className="inline-block rounded-xl bg-[#070A11] px-5 py-2.5 text-xs font-bold text-[#E5B842]"
        >
          Back to Catalogue
        </Link>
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

  return (
    <div className="space-y-12">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500"
      >
        <Link to="/" className="hover:text-[#070A11]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link to="/catalog" className="hover:text-[#070A11]">
          Catalogue
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link
          to={`/categories/${product.category.slug}`}
          className="hover:text-[#070A11]"
        >
          {product.category.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-[#070A11]">{product.name}</span>
      </nav>

      {/* Main Product Panel */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Multi-Image Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 shadow-sm">
            <img
              src={activeImage?.imageUrl ?? fallbackImg}
              alt={activeImage?.altText || product.name}
              onError={(e) => {
                if (e.currentTarget.src !== fallbackImg) {
                  e.currentTarget.src = fallbackImg;
                }
              }}
              className="h-full w-full object-cover"
            />

            <div className="absolute left-4 top-4 flex flex-wrap gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  isFrozen
                    ? "bg-[#070A11]/90 text-[#38BDF8] ring-1 ring-[#38BDF8]/50"
                    : "bg-[#070A11]/90 text-[#E5B842] ring-1 ring-[#E5B842]/50"
                }`}
              >
                {isFrozen ? (
                  <Snowflake className="h-3.5 w-3.5" />
                ) : (
                  <Truck className="h-3.5 w-3.5" />
                )}
                {isFrozen
                  ? "50 km Rayachoty Cold-Chain"
                  : "Pan-India Courier Eligible"}
              </span>
              {product.isSampleListing && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950">
                  Sample Placeholder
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
              aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
              className={`absolute right-4 top-4 rounded-full p-2.5 shadow-md transition cursor-pointer ${
                isWishlisted
                  ? "bg-rose-600 text-white"
                  : "bg-white/95 text-slate-700 hover:text-rose-600"
              }`}
            >
              <Heart className={`h-5 w-5 ${isWishlisted ? "fill-current" : ""}`} />
            </button>
          </div>

          {product.images.length > 1 && (
            <div
              className="flex gap-3 overflow-x-auto pb-1"
              role="list"
              aria-label="Product gallery thumbnails"
            >
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  aria-label={`View gallery image ${idx + 1}`}
                  aria-pressed={selectedImageIdx === idx}
                  className={`relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition cursor-pointer ${
                    selectedImageIdx === idx
                      ? "border-[#070A11] ring-2 ring-[#E5B842]"
                      : "border-slate-200 opacity-75 hover:opacity-100"
                  }`}
                >
                  <img
                    src={img.imageUrl}
                    alt={img.altText || `${product.name} view ${idx + 1}`}
                    onError={(e) => {
                      if (e.currentTarget.src !== fallbackImg) {
                        e.currentTarget.src = fallbackImg;
                      }
                    }}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Info, Pricing, MOQ & Delivery Eligibility */}
        <div className="lg:col-span-6 space-y-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Link
                to={`/categories/${product.category.slug}`}
                className="text-[#C59824] hover:underline"
              >
                {product.category.name}
              </Link>
              <span>SKU: {product.sku}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#070A11]">
              {product.name}
            </h1>

            {product.brand && (
              <div className="text-xs font-medium text-slate-600">
                Brand:{" "}
                <Link
                  to={`/catalog?brand=${encodeURIComponent(product.brand.slug)}`}
                  className="font-semibold text-[#070A11] underline decoration-[#E5B842]"
                >
                  {product.brand.name}
                </Link>
              </div>
            )}

            <p className="pt-1 text-sm leading-relaxed text-slate-600">
              {product.description || product.shortDescription}
            </p>
          </div>

          {/* Key Packaging / Unit Metadata */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Pack Size</div>
              <div className="mt-0.5 text-sm font-bold text-[#070A11]">
                {product.packSize}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Unit</div>
              <div className="mt-0.5 text-sm font-bold text-[#070A11]">
                {product.unit}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Gross Weight</div>
              <div className="mt-0.5 text-sm font-bold text-[#070A11]">
                {weightKg} kg
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Min Order Qty</div>
              <div className="mt-0.5 text-sm font-bold text-[#070A11]">
                {product.minOrderQty} {product.unit}
              </div>
            </div>
          </div>

          {/* Retail & Role-Gated Wholesale Pricing Block */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            {product.pricingStatus === "CONFIGURED" &&
            product.retailPricePaise !== null ? (
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-500">
                    Retail Price
                  </div>
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-2xl font-extrabold text-[#070A11]">
                      {formatPaiseToInr(
                        product.promoPricePaise ?? product.retailPricePaise,
                      )}
                    </span>
                    {product.promoPricePaise !== null && (
                      <span className="text-sm text-slate-400 line-through">
                        {formatPaiseToInr(product.retailPricePaise)}
                      </span>
                    )}
                  </div>
                </div>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                  {product.stockStatus === "IN_STOCK"
                    ? "In Stock"
                    : product.stockStatus === "OUT_OF_STOCK"
                      ? "Out of Stock"
                      : "Ready Stock at Depot"}
                </span>
              </div>
            ) : (
              <div>
                <div className="text-sm font-bold text-amber-950">
                  {product.isSampleListing
                    ? "Retail price & inventory pending RAIS Admin setup"
                    : "Ready Stock at Rayachoty Depot · Price pending Admin entry"}
                </div>
                <p className="mt-0.5 text-xs text-amber-900/80">
                  {product.isSampleListing
                    ? "Sample listing — prices are configured in Admin."
                    : "Live retail & wholesale rates are added in Stage 5 Admin. Call 9347453135 for immediate wholesale quotes."}
                </p>
              </div>
            )}

            {/* Wholesale Gate */}
            {product.wholesaleAccess.visible ? (
              <div className="rounded-xl border border-[#E5B842] bg-amber-50/80 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-[#070A11]">
                    <Building2 className="h-4 w-4 text-[#C59824]" />
                    Approved Wholesale Pricing Unlocked
                  </span>
                  {product.wholesaleAccess.unitPricePaise ? (
                    <span className="text-base font-extrabold text-[#070A11]">
                      {formatPaiseToInr(
                        product.wholesaleAccess.promoPricePaise ??
                          product.wholesaleAccess.unitPricePaise,
                      )}
                    </span>
                  ) : (
                    <span className="font-semibold text-amber-900">
                      Quote / Admin Entry Pending
                    </span>
                  )}
                </div>
                <p className="text-slate-700">{product.wholesaleAccess.message}</p>
                {product.wholesaleAccess.slabs &&
                  product.wholesaleAccess.slabs.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {product.wholesaleAccess.slabs.map((slab) => (
                        <span
                          key={slab.minQty}
                          className="rounded-lg bg-white px-2.5 py-1 font-semibold text-[#070A11] border border-amber-200"
                        >
                          {slab.minQty}+ {product.unit}:{" "}
                          {formatPaiseToInr(
                            slab.promoPricePaise ?? slab.unitPricePaise,
                          )}
                        </span>
                      ))}
                    </div>
                  )}
              </div>
            ) : (
              <div className="flex items-start justify-between gap-3 rounded-xl bg-white p-3 border border-slate-200/80 text-xs text-slate-600">
                <div className="flex items-start gap-2">
                  <Lock className="h-4 w-4 shrink-0 text-[#C59824] mt-0.5" />
                  <div>
                    <strong className="text-[#070A11]">Wholesale Pricing:</strong>{" "}
                    {product.wholesaleAccess.message}
                  </div>
                </div>
                <Link
                  to="/wholesale"
                  className="shrink-0 font-bold text-[#070A11] underline decoration-[#E5B842]"
                >
                  Apply
                </Link>
              </div>
            )}
          </div>

          {/* Quantity Selector & Add to Cart */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Quantity Selector
                </div>
                <div className="text-[11px] text-slate-500">
                  Min order: {product.minOrderQty} {product.unit}
                  {product.cartonQuantity
                    ? ` · Carton size: ${product.cartonQuantity}`
                    : ""}
                </div>
              </div>

              <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() =>
                    setQuantity((q) => Math.max(product.minOrderQty, q - 1))
                  }
                  className="p-2.5 text-[#070A11] hover:bg-slate-100 rounded-l-xl cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span
                  aria-live="polite"
                  className="min-w-[3rem] text-center text-sm font-bold text-[#070A11]"
                >
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="p-2.5 text-[#070A11] hover:bg-slate-100 rounded-r-xl cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {addError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {addError}
              </div>
            )}

            {product.pricingStatus === "CONFIGURED" &&
            product.stockStatus === "IN_STOCK" &&
            !product.isTemporarilyUnavailable ? (
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={addingCart}
                  onClick={async () => {
                    setAddingCart(true);
                    setAddError(null);
                    try {
                      await addToCart(product.id, quantity);
                      setAddedSuccess(true);
                      window.setTimeout(() => setAddedSuccess(false), 2500);
                    } catch (err) {
                      setAddError(
                        err instanceof Error
                          ? err.message
                          : "Could not add to cart",
                      );
                    } finally {
                      setAddingCart(false);
                    }
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#070A11] px-5 py-3 text-sm font-bold text-[#E5B842] hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
                >
                  {addedSuccess ? (
                    <>
                      <Check className="h-4 w-4" />
                      Added to Cart
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="h-4 w-4" />
                      {addingCart ? "Adding..." : "Add to Cart"}
                    </>
                  )}
                </button>
                <Link
                  to="/cart"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-4 py-3 text-xs font-bold text-[#070A11] hover:bg-slate-50"
                >
                  Go to Cart
                </Link>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                <strong className="text-[#070A11]">
                  Pricing &amp; Online Ordering Pending Admin Setup:
                </strong>{" "}
                This genuine RAIS SKU awaits price/stock configuration in Stage 5
                Admin. Call{" "}
                <a
                  href="tel:9347453135"
                  className="font-bold text-[#070A11] underline"
                >
                  9347453135
                </a>{" "}
                for direct depot orders.
              </div>
            )}
          </div>

          {/* Live Delivery Eligibility Panel */}
          <div
            className={`rounded-2xl border p-4 space-y-2 ${
              isDeliveryEligible === true
                ? isFrozen
                  ? "border-sky-200 bg-sky-50/70"
                  : "border-emerald-200 bg-emerald-50/60"
                : isDeliveryEligible === false
                  ? "border-rose-200 bg-rose-50/60"
                  : "border-slate-200 bg-slate-50"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#070A11]">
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
                    ? `Delivery Check · PIN ${activeDelivery.pincode}${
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
                className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#070A11] border border-slate-200 hover:border-[#070A11] cursor-pointer"
              >
                Change PIN
              </button>
            </div>

            {activeDelivery ? (
              <p className="text-xs leading-relaxed text-slate-700">
                {isFrozen
                  ? activeDelivery.frozen.message
                  : activeDelivery.packaging.message}
              </p>
            ) : (
              <p className="text-xs text-slate-600">
                Verify your PIN code to check{" "}
                {isFrozen
                  ? "50 km Rayachoty cold-chain eligibility."
                  : "Pan-India courier serviceability."}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Product Specifications Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C59824]">
          <Package className="h-4 w-4" />
          Specifications &amp; Fulfilment Details
        </div>
        <h2 className="mt-1 text-xl font-extrabold text-[#070A11]">
          Product Specifications
        </h2>

        <dl className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 py-3 gap-1">
            <dt className="font-semibold text-slate-500">Fulfilment Type</dt>
            <dd className="sm:col-span-2 font-medium text-[#070A11]">
              {isFrozen
                ? "LOCAL_FROZEN — 50 km radius around RAIS Agencies, Rayachoty"
                : "NATIONAL_PACKAGING — Pan-India Courier Shipping"}
            </dd>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 py-3 gap-1">
            <dt className="font-semibold text-slate-500">Pack Size &amp; Unit</dt>
            <dd className="sm:col-span-2 font-medium text-[#070A11]">
              {product.packSize} ({product.unit}) · {weightKg} kg per unit
            </dd>
          </div>
          {Object.entries(product.specifications).map(([key, value]) => (
            <div key={key} className="grid grid-cols-1 sm:grid-cols-3 py-3 gap-1">
              <dt className="font-semibold text-slate-500">{key}</dt>
              <dd className="sm:col-span-2 font-medium text-[#070A11]">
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
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#070A11]">
                Related {isFrozen ? "Frozen Products" : "Packaging & Supplies"}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                More items sharing the same fulfilment rules
              </p>
            </div>
            <Link
              to={`/catalog?fulfilment=${product.fulfilmentType}`}
              className="text-xs font-bold text-[#070A11] hover:underline"
            >
              View All →
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {product.relatedItems.map((rel) => (
              <ProductPreviewCard key={rel.id} item={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
