import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  Snowflake,
  Tag,
} from "lucide-react";
import { CheckoutPageSkeleton } from "../components/Skeletons";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useDelivery } from "../context/DeliveryContext";
import {
  addCustomerAddress,
  fetchCart,
  fetchPaymentConfig,
  formatPaiseToInr,
  placeOrderRequest,
  type PaymentMethodConfig,
} from "../lib/api";
import {
  formatCustomerTier,
  formatDedupedAddressLine,
  type CartSummaryResponse,
} from "@rais/shared";

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const buf = new Uint8Array(16);
    crypto.getRandomValues(buf);
    buf[6] = ((buf[6] ?? 0) & 0x0f) | 0x40;
    buf[8] = ((buf[8] ?? 0) & 0x3f) | 0x80;
    const hex = Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return `rais-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialPkgOnly = searchParams.get("mode") === "packaging_only";

  const { user, addresses, loadingAuth, refreshAccount } = useAuth();
  const { cart, couponCode, loadingCart, applyCoupon, refreshCart } = useCart();
  const { checkPincode } = useDelivery();

  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [couponInput, setCouponInput] = useState(couponCode);
  const [checkoutPackagingOnly, setCheckoutPackagingOnly] =
    useState(initialPkgOnly);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>(
    [],
  );
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<
    "COD" | "MANUAL_TEST"
  >("COD");
  const [notes, setNotes] = useState("");
  const [idempotencyKey] = useState(() => generateIdempotencyKey());

  // Inline new address form
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [addrLabel, setAddrLabel] = useState("Store / Delivery");
  const [addrRecipient, setAddrRecipient] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrCity, setAddrCity] = useState("Rayachoty");
  const [addrDistrict, setAddrDistrict] = useState("Annamayya");
  const [addrState, setAddrState] = useState("Andhra Pradesh");
  const [addrPincode, setAddrPincode] = useState("516269");

  const [placingOrder, setPlacingOrder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pkgOnlyPreview, setPkgOnlyPreview] = useState<CartSummaryResponse | null>(
    null,
  );

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === selectedAddressId) ?? null,
    [addresses, selectedAddressId],
  );

  useEffect(() => {
    setCouponInput(couponCode);
  }, [couponCode]);

  useEffect(() => {
    if (!checkoutPackagingOnly) {
      setPkgOnlyPreview(null);
      return;
    }
    const pin = selectedAddress?.pincode ?? cart?.pincode ?? null;
    void fetchCart({
      pincode: pin,
      coupon: couponCode || undefined,
      packagingOnly: true,
    })
      .then(setPkgOnlyPreview)
      .catch(() => setPkgOnlyPreview(null));
  }, [checkoutPackagingOnly, selectedAddress?.pincode, cart?.pincode, couponCode]);

  useEffect(() => {
    void fetchPaymentConfig()
      .then((res) => setPaymentMethods(res.methods))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      setAddrRecipient(user.fullName);
      setAddrPhone(user.phone ?? "");
    }
  }, [user]);

  useEffect(() => {
    if (addresses.length > 0 && !selectedAddressId) {
      const def = addresses.find((a) => a.isDefault) ?? addresses[0];
      if (def) {
        setSelectedAddressId(def.id);
        void checkPincode(def.pincode);
      }
    } else if (addresses.length === 0 && !loadingAuth && user) {
      setShowNewAddress(true);
    }
  }, [addresses, selectedAddressId, loadingAuth, user, checkPincode]);

  const handleSelectAddress = async (addrId: string) => {
    setSelectedAddressId(addrId);
    const addr = addresses.find((a) => a.id === addrId);
    if (addr) {
      await checkPincode(addr.pincode);
    }
  };

  const handleSaveNewAddress = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await addCustomerAddress({
        label: addrLabel,
        recipientName: addrRecipient,
        phone: addrPhone,
        line1: addrLine1,
        city: addrCity,
        district: addrDistrict,
        state: addrState,
        pincode: addrPincode,
        isDefault: addresses.length === 0,
      });
      await refreshAccount();
      setSelectedAddressId(created.id);
      setShowNewAddress(false);
      await checkPincode(created.pincode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save address");
    }
  };

  if (loadingAuth || loadingCart) {
    return <CheckoutPageSkeleton />;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-10">
        <div className="rounded-2xl border border-[#EAE9E4] bg-white p-8 text-center space-y-4">
        <Lock className="mx-auto h-10 w-10 text-[#C59824]" />
        <h1 className="text-xl font-extrabold text-[#070A11]">
          Sign in to complete checkout
        </h1>
        <p className="text-sm text-slate-600">
          Your cart items are preserved and will merge automatically into your
          account once you sign in or register.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to="/login?next=/checkout"
            className="rounded-xl bg-[#070A11] px-5 py-3 text-xs font-bold text-[#E5B842]"
          >
            Sign In
          </Link>
          <Link
            to="/login?mode=register&next=/checkout"
            className="rounded-xl border border-slate-300 px-5 py-3 text-xs font-bold text-[#070A11]"
          >
            Create Account
          </Link>
        </div>
        </div>
      </div>
    );
  }

  if (!cart || cart.totals.itemCount === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-10">
        <div className="rounded-2xl border border-[#EAE9E4] bg-white p-8 text-center space-y-4">
          <Package className="mx-auto h-10 w-10 text-[#737373]" />
          <h1 className="text-xl font-extrabold text-[#171717]">
            Your cart is empty
          </h1>
          <Link
            to="/catalog"
            className="inline-block rounded-lg bg-[#070A11] px-5 py-3 text-xs font-bold text-[#E5B842]"
          >
            Browse Catalogue
          </Link>
        </div>
      </div>
    );
  }

  const hasPkg = cart.packagingGroup.items.length > 0;
  const hasFrz = cart.frozenGroup.items.length > 0;
  const pinSyncing = Boolean(
    selectedAddress && cart.pincode && selectedAddress.pincode !== cart.pincode,
  );
  const frzEligible = cart.frozenGroup.eligible;
  const pkgEligible = cart.packagingGroup.eligible;

  const effectiveSummary =
    checkoutPackagingOnly && pkgOnlyPreview ? pkgOnlyPreview : cart;
  const activeSubtotal = checkoutPackagingOnly
    ? effectiveSummary.packagingGroup.subtotalPaise
    : effectiveSummary.totals.subtotalPaise;
  const activeShipping = checkoutPackagingOnly
    ? effectiveSummary.totals.packagingShippingPaise
    : effectiveSummary.totals.shippingPaise;
  const estimatedDiscount = effectiveSummary.totals.discountPaise;
  const activeTotal =
    checkoutPackagingOnly && pkgOnlyPreview
      ? pkgOnlyPreview.totals.grandTotalPaise
      : Math.max(0, activeSubtotal - estimatedDiscount + activeShipping);

  const canPlaceOrder =
    Boolean(selectedAddress) &&
    !pinSyncing &&
    (checkoutPackagingOnly
      ? hasPkg && pkgEligible
      : (!hasPkg || pkgEligible) && (!hasFrz || frzEligible));

  const handlePlaceOrder = async () => {
    if (!selectedAddress) {
      setError("Please select or save a delivery address first.");
      return;
    }
    setPlacingOrder(true);
    setError(null);
    try {
      const res = await placeOrderRequest({
        addressId: selectedAddress.id,
        paymentMethod: selectedPaymentMethod,
        couponCode: couponCode || undefined,
        notes: notes.trim() || undefined,
        checkoutPackagingOnly,
        idempotencyKey,
      });
      await refreshCart("");
      navigate(`/orders/${res.order.id}?placed=1`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not place your order",
      );
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-3.5 sm:px-6 pt-3 sm:pt-6 space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-black/8 bg-white px-4 py-3 shadow-2xs dark:border-white/10 dark:bg-[#111827]">
        <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#171717] dark:text-white">
          Checkout
        </h1>
        <Link
          to="/cart"
          className="text-xs font-bold text-[#737373] hover:text-[#171717] dark:text-slate-300"
        >
          Edit Cart
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-900"
        >
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Delivery Address */}
          <section className="rounded-2xl border border-[#EAE9E4] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-[#070A11] inline-flex items-center gap-2">
                <MapPin className="h-5 w-5 text-[#C59824]" />
                1. Delivery Address
              </h2>
              <button
                type="button"
                onClick={() => setShowNewAddress((p) => !p)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#070A11] hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {showNewAddress ? "Cancel" : "Add New Address"}
              </button>
            </div>

            {addresses.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((addr) => {
                  const isSel = selectedAddressId === addr.id;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => void handleSelectAddress(addr.id)}
                      className={`rounded-2xl border p-4 text-left text-xs transition cursor-pointer ${
                        isSel
                          ? "border-[#070A11] bg-amber-50/40 ring-2 ring-[#E5B842]"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-[#070A11]">
                        <span>{addr.label}</span>
                        {isSel && (
                          <CheckCircle2 className="h-4 w-4 text-[#070A11]" />
                        )}
                      </div>
                      <div className="mt-1 text-slate-700">
                        {addr.recipientName} · {addr.phone}
                      </div>
                      <div className="mt-1 text-slate-600">
                        {formatDedupedAddressLine([
                          addr.line1,
                          addr.line2,
                          addr.city,
                          addr.district,
                          addr.state,
                        ])}{" "}
                        – <strong>{addr.pincode}</strong>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {showNewAddress && (
              <form
                onSubmit={handleSaveNewAddress}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3"
              >
                <div className="text-xs font-bold text-[#070A11]">
                  Save New Delivery Address
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder="Label"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={addrRecipient}
                    onChange={(e) => setAddrRecipient(e.target.value)}
                    placeholder="Recipient Name"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={addrPhone}
                    onChange={(e) =>
                      setAddrPhone(
                        e.target.value.replace(/[^0-9]/g, "").slice(0, 10),
                      )
                    }
                    placeholder="10-digit Mobile"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={addrPincode}
                    onChange={(e) =>
                      setAddrPincode(
                        e.target.value.replace(/[^0-9]/g, "").slice(0, 6),
                      )
                    }
                    placeholder="6-digit PIN Code"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={addrLine1}
                  onChange={(e) => setAddrLine1(e.target.value)}
                  placeholder="Door No., Street, Landmark"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    placeholder="City / Town"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={addrDistrict}
                    onChange={(e) => setAddrDistrict(e.target.value)}
                    placeholder="District"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={addrState}
                    onChange={(e) => setAddrState(e.target.value)}
                    placeholder="State"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] cursor-pointer"
                >
                  Save &amp; Use Address
                </button>
              </form>
            )}
          </section>

          {/* 2. Dual Fulfilment Review */}
          <section className="rounded-2xl border border-[#EAE9E4] bg-white p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-[#171717]">
              2. Fulfilment &amp; Delivery Rules
            </h2>

            {pinSyncing ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                Verifying delivery eligibility for PIN{" "}
                <strong>{selectedAddress?.pincode}</strong>...
              </div>
            ) : (
              hasFrz &&
              !frzEligible && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900 space-y-2">
                  <div className="flex items-center gap-2 font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      Frozen products cannot be delivered to PIN {cart.pincode}
                    </span>
                  </div>
                  <p>{cart.frozenGroup.eligibilityMessage}</p>
                  {hasPkg && pkgEligible && (
                    <label className="flex items-center gap-2 pt-1 font-bold text-[#070A11] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checkoutPackagingOnly}
                        onChange={(e) =>
                          setCheckoutPackagingOnly(e.target.checked)
                        }
                      />
                      <span>
                        Check out Packaging items only (leave Frozen items in
                        cart)
                      </span>
                    </label>
                  )}
                </div>
              )
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {hasPkg && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-1.5">
                  <div className="font-bold text-[#070A11] inline-flex items-center gap-1.5">
                    <Package className="h-4 w-4 text-[#C59824]" />
                    Packaging Courier Group ({cart.packagingGroup.itemCount})
                  </div>
                  <p className="text-slate-600">
                    {cart.packagingGroup.eligibilityMessage}
                  </p>
                  <div className="font-semibold text-[#070A11]">
                    Shipping:{" "}
                    {cart.totals.packagingShippingPaise === 0
                      ? "Free"
                      : formatPaiseToInr(cart.totals.packagingShippingPaise)}
                  </div>
                </div>
              )}

              {hasFrz && !checkoutPackagingOnly && (
                <div
                  className={`rounded-2xl border p-4 text-xs space-y-1.5 ${
                    frzEligible
                      ? "border-sky-200 bg-sky-50/50"
                      : "border-rose-200 bg-rose-50/50"
                  }`}
                >
                  <div className="font-bold text-[#070A11] inline-flex items-center gap-1.5">
                    <Snowflake className="h-4 w-4 text-[#0284C7]" />
                    Local Frozen Delivery ({cart.frozenGroup.itemCount})
                  </div>
                  <p className="text-slate-600">
                    {cart.frozenGroup.eligibilityMessage}
                  </p>
                  {frzEligible && (
                    <div className="font-semibold text-[#070A11]">
                      Cold-chain fee:{" "}
                      {cart.totals.frozenDeliveryPaise === 0
                        ? "Free"
                        : formatPaiseToInr(cart.totals.frozenDeliveryPaise)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 3. Payment Method */}
          <section className="rounded-2xl border border-[#EAE9E4] bg-white p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-[#171717] inline-flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#C59824]" />
              3. Payment Method
            </h2>

            <div className="space-y-2.5">
              {paymentMethods.map((pm) => {
                const isSelected = selectedPaymentMethod === pm.id;
                return (
                  <label
                    key={pm.id}
                    className={`flex items-start gap-3 rounded-2xl border p-4 text-xs transition ${
                      !pm.enabled
                        ? "border-slate-100 bg-slate-50 opacity-60 cursor-not-allowed"
                        : isSelected
                          ? "border-[#070A11] bg-amber-50/40 ring-2 ring-[#E5B842] cursor-pointer"
                          : "border-slate-200 hover:border-slate-300 cursor-pointer"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      disabled={!pm.enabled}
                      checked={isSelected}
                      onChange={() => {
                        if (pm.id === "COD" || pm.id === "MANUAL_TEST") {
                          setSelectedPaymentMethod(pm.id);
                        }
                      }}
                      className="mt-1"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-bold text-[#070A11]">
                        <span>{pm.label}</span>
                        {pm.mode === "TEST" && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-950">
                            Test Flow
                          </span>
                        )}
                        {pm.mode === "UNCONFIGURED" && (
                          <span className="rounded-full bg-[#F7F7F5] px-2 py-0.5 text-[10px] text-[#737373] border border-[#EAE9E4]">
                            Coming Soon
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600">{pm.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="order-notes"
                className="block text-xs font-bold text-[#070A11]"
              >
                Delivery Instructions / GST Notes (Optional)
              </label>
              <input
                id="order-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Shop timings, gate landmark, or GST invoice note"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs"
              />
            </div>
          </section>
        </div>

        {/* Right: Review & Place Order */}
        <aside className="lg:col-span-4 rounded-2xl border border-[#EAE9E4] bg-white p-6 shadow-xs space-y-5">
          <h2 className="text-lg font-extrabold text-[#070A11]">
            Final Order Review
          </h2>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await applyCoupon(couponInput);
            }}
            className="space-y-1.5 border-b border-slate-100 pb-4"
          >
            <label
              htmlFor="checkout-coupon"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600"
            >
              <Tag className="h-3.5 w-3.5 text-[#C59824]" />
              Promo Code
            </label>
            <div className="flex gap-2">
              <input
                id="checkout-coupon"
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
            {effectiveSummary.appliedCoupon && (
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                <span>
                  Applied {effectiveSummary.appliedCoupon.code} (-
                  {formatPaiseToInr(effectiveSummary.appliedCoupon.discountPaise)})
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
            )}
            {effectiveSummary.couponError && (
              <div className="text-xs font-semibold text-rose-700">
                {effectiveSummary.couponError}
              </div>
            )}
          </form>

          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Account Pricing Tier</dt>
              <dd className="font-bold text-[#070A11]">
                {formatCustomerTier(
                  user.wholesaleApproved ? "WHOLESALE" : "RETAIL",
                )}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Items Subtotal</dt>
              <dd className="font-bold text-[#070A11]">
                {formatPaiseToInr(activeSubtotal)}
              </dd>
            </div>
            {estimatedDiscount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Coupon ({couponCode})</dt>
                <dd className="font-bold">
                  -{formatPaiseToInr(estimatedDiscount)}
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-slate-600">Delivery &amp; Shipping</dt>
              <dd className="font-bold text-[#070A11]">
                {activeShipping === 0 ? "Free" : formatPaiseToInr(activeShipping)}
              </dd>
            </div>
            <div className="flex justify-between text-xs text-slate-500">
              <dt>Included GST (HSN-wise)</dt>
              <dd className="font-semibold text-[#070A11]">
                {(() => {
                  const taxSum = checkoutPackagingOnly
                    ? effectiveSummary.packagingGroup.items.reduce(
                        (acc, it) => acc + (it.includedTaxPaise ?? 0),
                        0,
                      )
                    : (effectiveSummary.totals.includedTaxPaise ?? 0);
                  return taxSum > 0
                    ? formatPaiseToInr(taxSum)
                    : "Inclusive per HSN";
                })()}
              </dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-[#070A11]">
              <dt>Order Total</dt>
              <dd>{formatPaiseToInr(activeTotal)}</dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={!canPlaceOrder || placingOrder}
            onClick={handlePlaceOrder}
            className="w-full rounded-xl bg-[#070A11] px-5 py-3.5 text-sm font-bold text-[#E5B842] hover:bg-slate-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {placingOrder ? "Placing Order..." : "Place Order"}
          </button>

          <div className="flex items-start gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>
              Protected by verified live pricing, live stock checks, and
              duplicate-order safeguard.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
