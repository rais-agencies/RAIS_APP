import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Snowflake,
  Tag,
  Trash2,
  Truck,
} from "lucide-react";
import type { CartFulfilmentGroupSummary } from "@rais/shared";
import { useCart } from "../context/CartContext";
import { useDelivery } from "../context/DeliveryContext";
import { fetchCart, formatPaiseToInr } from "../lib/api";
import type { CartSummaryResponse } from "@rais/shared";

export function CartPage() {
  const navigate = useNavigate();
  const { activeDelivery, setPinModalOpen } = useDelivery();
  const {
    cart,
    couponCode,
    loadingCart,
    cartError,
    updateQuantity,
    removeItem,
    applyCoupon,
    clearCart,
  } = useCart();

  const [couponInput, setCouponInput] = useState(couponCode);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pkgOnlySummary, setPkgOnlySummary] =
    useState<CartSummaryResponse | null>(null);

  useEffect(() => {
    setCouponInput(couponCode);
  }, [couponCode]);

  const handleCouponSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await applyCoupon(couponInput);
  };

  const handleQtyChange = async (productId: string, nextQty: number) => {
    setBusyId(productId);
    setActionError(null);
    try {
      await updateQuantity(productId, nextQty);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update quantity",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (productId: string) => {
    setBusyId(productId);
    setActionError(null);
    try {
      await removeItem(productId);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not remove item",
      );
    } finally {
      setBusyId(null);
    }
  };

  const renderGroup = (
    group: CartFulfilmentGroupSummary,
    title: string,
    isFrozen: boolean,
  ) => {
    if (group.items.length === 0) return null;

    return (
      <section
        className={`rounded-3xl border bg-white p-5 sm:p-6 shadow-xs space-y-4 ${
          group.eligible ? "border-slate-200" : "border-rose-300 bg-rose-50/15"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div
              className={`inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider ${
                isFrozen ? "text-[#0284C7]" : "text-[#C59824]"
              }`}
            >
              {isFrozen ? (
                <Snowflake className="h-4 w-4" />
              ) : (
                <Truck className="h-4 w-4" />
              )}
              <span>{title}</span>
            </div>
            <p className="text-xs text-slate-600">{group.eligibilityMessage}</p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
              group.eligible
                ? isFrozen
                  ? "bg-sky-50 text-sky-900"
                  : "bg-emerald-50 text-emerald-900"
                : "bg-rose-100 text-rose-900"
            }`}
          >
            {group.eligible ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {group.eligible
              ? group.deliveryChargePaise === 0
                ? "Free Delivery"
                : `Delivery: ${formatPaiseToInr(group.deliveryChargePaise)}`
              : "Delivery Restricted"}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {group.items.map((item) => {
            const fallbackImg = isFrozen
              ? "/assets/placeholders/frozen-coldchain-view.svg"
              : "/assets/placeholders/packaging-spec-view.svg";

            return (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <Link
                    to={`/products/${item.slug}`}
                    className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                  >
                    <img
                      src={item.imageUrl || fallbackImg}
                      alt={item.name}
                      onError={(e) => {
                        if (e.currentTarget.src !== fallbackImg) {
                          e.currentTarget.src = fallbackImg;
                        }
                      }}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  <div className="min-w-0 space-y-1">
                    <Link
                      to={`/products/${item.slug}`}
                      className="text-sm font-bold text-[#070A11] hover:text-[#C59824] line-clamp-2"
                    >
                      {item.name}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span>{item.sku}</span>
                      <span>·</span>
                      <span>
                        {item.packSize} ({item.unit})
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-semibold ${
                          item.pricingTierApplied === "WHOLESALE"
                            ? "bg-amber-100 text-amber-950"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {item.pricingTierApplied === "WHOLESALE"
                          ? "Wholesale Rate"
                          : "Retail Rate"}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-700">
                      Unit price: {formatPaiseToInr(item.unitPricePaise)} · Stock:{" "}
                      {item.availableStock}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
                    <button
                      type="button"
                      disabled={
                        busyId === item.productId ||
                        item.quantity <= item.minOrderQty
                      }
                      aria-label={`Decrease quantity of ${item.name}`}
                      onClick={() =>
                        void handleQtyChange(item.productId, item.quantity - 1)
                      }
                      className="flex h-10 w-10 items-center justify-center text-[#070A11] hover:bg-slate-200 disabled:opacity-40 rounded-l-xl cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[2.25rem] text-center text-xs font-bold text-[#070A11]">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={
                        busyId === item.productId ||
                        item.quantity >= item.availableStock
                      }
                      aria-label={`Increase quantity of ${item.name}`}
                      onClick={() =>
                        void handleQtyChange(item.productId, item.quantity + 1)
                      }
                      className="flex h-10 w-10 items-center justify-center text-[#070A11] hover:bg-slate-200 disabled:opacity-40 rounded-r-xl cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="text-right min-w-[4.5rem]">
                    <div className="text-sm font-extrabold text-[#070A11]">
                      {formatPaiseToInr(item.lineTotalPaise)}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === item.productId}
                    aria-label={`Remove ${item.name}`}
                    onClick={() => void handleRemove(item.productId)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const hasItems = (cart?.totals.itemCount ?? 0) > 0;
  const hasMixedBlock =
    hasItems &&
    cart !== null &&
    cart.packagingGroup.items.length > 0 &&
    cart.frozenGroup.items.length > 0 &&
    !cart.frozenGroup.eligible;

  useEffect(() => {
    if (!hasMixedBlock || !cart?.totals.checkoutPackagingOnlyAllowed) {
      setPkgOnlySummary(null);
      return;
    }
    const controller = new AbortController();
    void fetchCart({
      pincode: cart.pincode,
      coupon: couponCode || undefined,
      packagingOnly: true,
    })
      .then((res) => {
        if (!controller.signal.aborted) {
          setPkgOnlySummary(res);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setPkgOnlySummary(null);
        }
      });
    return () => controller.abort();
  }, [
    hasMixedBlock,
    cart?.totals.checkoutPackagingOnlyAllowed,
    cart?.pincode,
    cart?.packagingGroup.subtotalPaise,
    couponCode,
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <div className="rounded-2xl bg-[#070A11] p-6 sm:p-8 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">
            Shopping Cart
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-300">
            Packaging products ship nationwide; Frozen foods ship within 50 km
            of Rayachoty under separate fulfilment rules.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPinModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-bold text-[#E5B842] hover:bg-white/10 cursor-pointer"
        >
          <MapPin className="h-4 w-4" />
          <span>
            {activeDelivery
              ? `PIN ${activeDelivery.pincode} (${activeDelivery.location?.city ?? "Unverified"})`
              : "Check Delivery PIN"}
          </span>
        </button>
      </div>

      {(cartError || actionError) && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-900"
        >
          {actionError ?? cartError}
        </div>
      )}

      {loadingCart && !cart ? (
        <div className="h-64 animate-pulse rounded-2xl bg-white border border-[#EAE9E4]" />
      ) : !hasItems || !cart ? (
        <div className="rounded-2xl border border-dashed border-[#D4D3CE] bg-white p-10 text-center space-y-4">
          <ShoppingBag className="mx-auto h-12 w-12 text-[#737373]" />
          <h2 className="text-xl font-extrabold text-[#171717]">
            Your cart is empty
          </h2>
          <p className="mx-auto max-w-md text-xs sm:text-sm text-[#737373]">
            Explore food-service packaging across India and fresh 50 km frozen
            essentials dispatched from RAIS Agencies, Rayachoty.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/catalog?fulfilment=NATIONAL_PACKAGING"
              className="rounded-lg bg-[#070A11] px-5 py-2.5 text-xs font-bold text-[#E5B842]"
            >
              Shop Packaging
            </Link>
            <Link
              to="/catalog?fulfilment=LOCAL_FROZEN"
              className="rounded-lg border border-[#E2E1DC] bg-white px-5 py-2.5 text-xs font-bold text-[#171717] hover:border-[#070A11]"
            >
              Shop Frozen Foods
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Separate Fulfilment Groups */}
          <div className="lg:col-span-8 space-y-6">
            {renderGroup(
              cart.packagingGroup,
              "PACKAGING — Nationwide Shipping",
              false,
            )}
            {renderGroup(
              cart.frozenGroup,
              "FROZEN FOOD — Local Delivery",
              true,
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-2.5 shadow-xs border border-black/5">
              <Link
                to="/catalog"
                className="inline-flex h-9 items-center text-xs font-bold text-[#070A11] hover:underline"
              >
                ← Continue Shopping
              </Link>
              <button
                type="button"
                onClick={() => void clearCart()}
                className="inline-flex h-9 items-center rounded-full bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                Clear Cart
              </button>
            </div>
          </div>

          {/* Right: Coupon & Order Summary */}
          <aside className="lg:col-span-4 rounded-2xl border border-black/5 bg-white p-5 sm:p-6 shadow-xs space-y-5">
            <h2 className="text-lg font-extrabold text-[#070A11]">
              Order Summary
            </h2>

            {/* Coupon Code */}
            <form onSubmit={handleCouponSubmit} className="space-y-2">
              <label
                htmlFor="coupon-input"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-600"
              >
                <Tag className="h-3.5 w-3.5 text-[#C59824]" />
                Apply Coupon Code
              </label>
              <div className="flex gap-2">
                <input
                  id="coupon-input"
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter promo code"
                  className="min-h-[40px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold uppercase focus:border-[#070A11] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {(() => {
                const shownCoupon =
                  hasMixedBlock &&
                  cart.totals.checkoutPackagingOnlyAllowed &&
                  pkgOnlySummary
                    ? pkgOnlySummary.appliedCoupon
                    : cart.appliedCoupon;
                if (!shownCoupon) return null;
                return (
                  <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                    <span>
                      Applied {shownCoupon.code} (-
                      {formatPaiseToInr(shownCoupon.discountPaise)})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponInput("");
                        void applyCoupon("");
                      }}
                      className="underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                );
              })()}
              {cart.couponError && (
                <div className="text-xs font-semibold text-rose-700">
                  {cart.couponError}
                </div>
              )}
            </form>

            {(() => {
              const isPkgOnlyMode =
                hasMixedBlock && cart.totals.checkoutPackagingOnlyAllowed;
              const summaryTotals =
                isPkgOnlyMode && pkgOnlySummary
                  ? pkgOnlySummary.totals
                  : isPkgOnlyMode
                    ? {
                        ...cart.totals,
                        itemCount: cart.packagingGroup.itemCount,
                        subtotalPaise: cart.packagingGroup.subtotalPaise,
                        discountPaise: 0,
                        frozenDeliveryPaise: 0,
                        grandTotalPaise:
                          cart.packagingGroup.subtotalPaise +
                          cart.totals.packagingShippingPaise,
                      }
                    : cart.totals;
              const activeCoupon =
                isPkgOnlyMode && pkgOnlySummary
                  ? pkgOnlySummary.appliedCoupon
                  : cart.appliedCoupon;

              return (
                <>
                  <dl className="space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-slate-600">
                        {isPkgOnlyMode
                          ? `Packaging Subtotal (${cart.packagingGroup.itemCount} items)`
                          : `Subtotal (${summaryTotals.itemCount} items)`}
                      </dt>
                      <dd className="font-bold text-[#070A11]">
                        {formatPaiseToInr(summaryTotals.subtotalPaise)}
                      </dd>
                    </div>
                    {isPkgOnlyMode && (
                      <div className="flex justify-between text-xs text-rose-700">
                        <dt>
                          Frozen items excluded ({cart.frozenGroup.itemCount}{" "}
                          items)
                        </dt>
                        <dd className="line-through">
                          {formatPaiseToInr(cart.frozenGroup.subtotalPaise)}
                        </dd>
                      </div>
                    )}
                    {summaryTotals.discountPaise > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <dt>
                          Coupon Discount
                          {activeCoupon ? ` (${activeCoupon.code})` : ""}
                        </dt>
                        <dd className="font-bold">
                          -{formatPaiseToInr(summaryTotals.discountPaise)}
                        </dd>
                      </div>
                    )}
                    {cart.packagingGroup.items.length > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-slate-600">Packaging Courier</dt>
                        <dd className="font-bold text-[#070A11]">
                          {cart.packagingGroup.eligible
                            ? summaryTotals.packagingShippingPaise === 0
                              ? "Free"
                              : formatPaiseToInr(
                                  summaryTotals.packagingShippingPaise,
                                )
                            : "Unavailable"}
                        </dd>
                      </div>
                    )}
                    {cart.frozenGroup.items.length > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-slate-600">Frozen Local Delivery</dt>
                        <dd className="font-bold text-[#070A11]">
                          {cart.frozenGroup.eligible
                            ? summaryTotals.frozenDeliveryPaise === 0
                              ? "Free"
                              : formatPaiseToInr(
                                  summaryTotals.frozenDeliveryPaise,
                                )
                            : "Outside 50 km"}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between text-xs text-slate-500">
                      <dt>Included Taxes (GST per HSN)</dt>
                      <dd className="font-semibold text-[#070A11]">
                        {summaryTotals.includedTaxPaise !== undefined &&
                        summaryTotals.includedTaxPaise > 0
                          ? formatPaiseToInr(summaryTotals.includedTaxPaise)
                          : "Inclusive per HSN"}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-[#070A11]">
                      <dt>
                        {isPkgOnlyMode
                          ? "Payable Total (Packaging)"
                          : "Estimated Total"}
                      </dt>
                      <dd>{formatPaiseToInr(summaryTotals.grandTotalPaise)}</dd>
                    </div>
                  </dl>
                </>
              );
            })()}

            {hasMixedBlock && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-2">
                <div className="font-bold">
                  Frozen items unavailable for PIN {cart.pincode}
                </div>
                <p>
                  Frozen products are never shipped via standard courier. You
                  can still check out your Packaging items across India, or
                  switch to a Rayachoty 50 km PIN.
                </p>
              </div>
            )}

            <div className="space-y-2.5">
              {cart.totals.checkoutAllowedAll ? (
                <button
                  type="button"
                  onClick={() => navigate("/checkout")}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#070A11] px-5 py-3.5 text-sm font-bold text-[#E5B842] hover:bg-slate-900 cursor-pointer"
                >
                  Proceed to Checkout
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : cart.totals.checkoutPackagingOnlyAllowed ? (
                <button
                  type="button"
                  onClick={() => navigate("/checkout?mode=packaging_only")}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#070A11] px-5 py-3.5 text-sm font-bold text-[#E5B842] hover:bg-slate-900 cursor-pointer"
                >
                  <Package className="h-4 w-4" />
                  Checkout Packaging Items Only
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPinModalOpen(true)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-5 py-3 text-xs font-bold text-rose-900 cursor-pointer"
                >
                  Update Delivery PIN to Continue
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
