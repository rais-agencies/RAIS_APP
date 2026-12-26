import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Snowflake,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { useCart } from "../context/CartContext";
import { useDelivery } from "../context/DeliveryContext";
import { formatPaiseToInr } from "../lib/api";
import { formatPackLabel, formatProductDisplayName } from "../lib/displayFormat";

export function CartDrawer() {
  const navigate = useNavigate();
  const { activeDelivery, setPinModalOpen } = useDelivery();
  const {
    cart,
    cartCount,
    cartError,
    drawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
  } = useCart();
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    const onBackOverlay = (e: Event) => {
      e.preventDefault();
      closeDrawer();
    };
    window.addEventListener("keydown", onEsc);
    window.addEventListener("rais:close-overlay", onBackOverlay);
    return () => {
      window.removeEventListener("keydown", onEsc);
      window.removeEventListener("rais:close-overlay", onBackOverlay);
    };
  }, [drawerOpen, closeDrawer]);

  const pkgGroup = cart?.packagingGroup ?? null;
  const frzGroup = cart?.frozenGroup ?? null;
  const hasItems = (pkgGroup?.items.length ?? 0) + (frzGroup?.items.length ?? 0) > 0;

  const handleQty = async (productId: string, qty: number) => {
    setBusyId(productId);
    try {
      await updateQuantity(productId, qty);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (productId: string) => {
    setBusyId(productId);
    try {
      await removeItem(productId);
    } finally {
      setBusyId(null);
    }
  };

  const renderGroup = (
    title: string,
    subtitle: string,
    group: NonNullable<typeof pkgGroup>,
    isFrozen: boolean,
  ) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 border-b border-[#EAE9E4] pb-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#171717]">
          {isFrozen ? (
            <Snowflake className="h-3.5 w-3.5 text-[#0284C7]" />
          ) : (
            <Truck className="h-3.5 w-3.5 text-[#C59824]" />
          )}
          <span>{title}</span>
        </div>
        <span
          className={`text-[11px] font-semibold ${
            group.eligible ? "text-[#737373]" : "text-rose-700"
          }`}
        >
          {subtitle}
        </span>
      </div>

      {!group.eligible && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-900">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
          <span>{group.eligibilityMessage}</span>
        </div>
      )}

      <ul className="divide-y divide-[#F0EFEA]">
        {group.items.map((item) => {
          const fallbackImg = isFrozen
            ? "/assets/placeholders/frozen-coldchain-view.svg"
            : "/assets/placeholders/packaging-spec-view.svg";
          const busy = busyId === item.productId;
          return (
            <li key={item.id} className="flex gap-3 py-3">
              <Link
                to={`/products/${item.slug}`}
                onClick={closeDrawer}
                className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[#EAE9E4] bg-white p-1"
              >
                <img
                  src={item.imageUrl || fallbackImg}
                  alt={item.name}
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
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/products/${item.slug}`}
                    onClick={closeDrawer}
                    className="line-clamp-2 text-xs font-semibold text-[#171717] hover:underline"
                  >
                    {formatProductDisplayName(item.name)}
                  </Link>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRemove(item.productId)}
                    aria-label={`Remove ${item.name}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#737373] hover:bg-[#F7F7F5] hover:text-rose-600 disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-0.5 text-[11px] text-[#737373]">
                  {formatPackLabel(item.packSize)} · {formatPaiseToInr(item.unitPricePaise)} /{" "}
                  {item.unit}
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <div className="inline-flex items-center rounded-lg border border-[#E2E1DC] bg-[#F7F7F5]">
                    <button
                      type="button"
                      disabled={item.quantity <= item.minOrderQty}
                      onClick={() =>
                        void handleQty(item.productId, item.quantity - 1)
                      }
                      aria-label="Decrease quantity"
                      className="inline-flex h-9 w-9 items-center justify-center text-[#171717] hover:bg-white disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-2.5 text-xs font-bold text-[#171717] font-mono-tech">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={item.quantity >= item.availableStock}
                      onClick={() =>
                        void handleQty(item.productId, item.quantity + 1)
                      }
                      aria-label="Increase quantity"
                      className="inline-flex h-9 w-9 items-center justify-center text-[#171717] hover:bg-white disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <span className="text-xs font-bold text-[#171717]">
                    {formatPaiseToInr(item.lineTotalPaise)}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <AnimatePresence>
      {drawerOpen && (
        <motion.div
          key="rais-cart-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end justify-center md:items-stretch md:justify-end bg-[#070A11]/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping cart drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
        >
          <motion.div
            initial={{ y: 40, opacity: 0.96 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 48, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 34 }}
            className="flex max-h-[88dvh] md:max-h-full md:h-full w-full md:max-w-md flex-col rounded-t-3xl md:rounded-none bg-white dark:bg-[#0D1322] md:pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl overflow-hidden"
          >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-black/15 dark:bg-white/20 md:hidden" />
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#EAE9E4] dark:border-white/10 px-5 py-3.5 md:py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#070A11]" />
            <div>
              <h2 className="text-base font-extrabold text-[#171717]">
                Your Cart ({cartCount})
              </h2>
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  setPinModalOpen(true);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#737373] hover:text-[#171717]"
              >
                <MapPin className="h-3 w-3 text-[#C59824]" />
                {activeDelivery
                  ? `Delivering to ${activeDelivery.location?.city ?? activeDelivery.pincode} (${activeDelivery.pincode})`
                  : "Set delivery PIN code"}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close cart drawer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#737373] hover:bg-[#F7F7F5] hover:text-[#171717]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {cartError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-900"
            >
              {cartError}
            </div>
          )}
          {!hasItems ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center space-y-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F7F7F5] text-[#737373]">
                <ShoppingBag className="h-8 w-8" />
              </div>
              <div>
                <p className="text-base font-bold text-[#171717]">
                  Your cart is empty
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#737373]">
                  Explore food-service packaging across India or local 50 km
                  frozen food essentials from Rayachoty.
                </p>
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    navigate("/catalog?fulfilment=NATIONAL_PACKAGING");
                  }}
                  className="rounded-lg bg-[#070A11] px-4 py-2.5 text-xs font-bold text-[#E5B842]"
                >
                  Shop Packaging
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    navigate("/catalog?fulfilment=LOCAL_FROZEN");
                  }}
                  className="rounded-lg border border-[#E2E1DC] bg-white px-4 py-2.5 text-xs font-semibold text-[#171717]"
                >
                  Shop Frozen
                </button>
              </div>
            </div>
          ) : (
            <>
              {pkgGroup &&
                pkgGroup.items.length > 0 &&
                renderGroup(
                  "Packaging — Nationwide Shipping",
                  pkgGroup.eligible ? "India Courier" : "Check PIN",
                  pkgGroup,
                  false,
                )}

              {frzGroup &&
                frzGroup.items.length > 0 &&
                renderGroup(
                  "Frozen Food — Local Delivery",
                  frzGroup.eligible ? "Within 50 km" : "Restricted > 50 km",
                  frzGroup,
                  true,
                )}

              <div className="rounded-2xl border border-dashed border-[#DFDBD0] bg-[#FAF9F6] p-3.5 flex items-center justify-between gap-3 text-xs dark:border-white/15 dark:bg-white/[0.03]">
                <div className="space-y-0.5 min-w-0">
                  <div className="font-bold text-[#171717]">
                    Need restaurant boxes or sauces too?
                  </div>
                  <div className="text-[11px] text-[#737373]">
                    Add Pan-India packaging in the same checkout.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    navigate("/catalog?fulfilment=NATIONAL_PACKAGING");
                  }}
                  className="shrink-0 rounded-lg border border-[#D4D3CE] bg-white px-3 py-1.5 text-[11px] font-bold text-[#070A11] hover:border-[#070A11] cursor-pointer"
                >
                  Add Packaging
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer Totals */}
        {hasItems && cart && (
          <div className="border-t border-[#EAE9E4] bg-[#F7F7F5] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3 dark:border-white/10 dark:bg-[#0D1322]">
            <div className="space-y-1 text-xs text-[#737373]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-semibold text-[#171717]">
                  {formatPaiseToInr(cart.totals.subtotalPaise)}
                </span>
              </div>
              {cart.totals.discountPaise > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon ({cart.appliedCoupon?.code})</span>
                  <span className="font-bold">
                    -{formatPaiseToInr(cart.totals.discountPaise)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Estimated Delivery</span>
                <span className="font-semibold text-[#171717]">
                  {cart.totals.shippingPaise === 0
                    ? "Free / Calculated at checkout"
                    : formatPaiseToInr(cart.totals.shippingPaise)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E6E5E1] pt-2 text-sm font-extrabold text-[#171717]">
                <span>Estimated Total</span>
                <span>{formatPaiseToInr(cart.totals.grandTotalPaise)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/cart"
                onClick={closeDrawer}
                className="inline-flex items-center justify-center rounded-lg border border-[#D4D3CE] bg-white px-4 py-2.5 text-xs font-bold text-[#171717] hover:border-[#070A11]"
              >
                Full Cart
              </Link>
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  navigate(
                    cart.totals.checkoutAllowedAll ? "/checkout" : "/cart",
                  );
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#070A11] px-4 py-2.5 text-xs font-bold text-[#E5B842] hover:bg-slate-900"
              >
                <span>
                  {cart.totals.checkoutAllowedAll ? "Checkout" : "Review Cart"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
