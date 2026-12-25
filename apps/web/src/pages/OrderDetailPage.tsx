import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  FileText,
  MapPin,
  Package,
  RotateCcw,
  Snowflake,
  Truck,
} from "lucide-react";
import {
  formatCustomerTier,
  formatDedupedAddressLine,
  formatFulfilmentStatus,
  formatIstDateTime,
  formatOrderStatus,
  formatPaymentMethod,
  formatPaymentStatus,
  type OrderDetail,
} from "@rais/shared";
import { OrderDetailSkeleton } from "../components/Skeletons";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import {
  fetchOrderDetail,
  formatPaiseToInr,
  reorderOrderRequest,
  submitOrderReturnRequest,
} from "../lib/api";

const ORDER_STEPS = [
  { key: "PENDING", label: "Placed" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "PROCESSING", label: "Packed" },
  { key: "PARTIALLY_DISPATCHED", label: "Dispatched" },
  { key: "COMPLETED", label: "Delivered" },
] as const;

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, loadingAuth } = useAuth();
  const { refreshCart } = useCart();

  const justPlaced = searchParams.get("placed") === "1";

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [returnReason, setReturnReason] = useState("Damaged packaging / leak");
  const [returnDetails, setReturnDetails] = useState("");
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [returnBanner, setReturnBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!loadingAuth && !user) {
      navigate(`/login?next=/orders/${id}`);
      return;
    }
    if (user && id) {
      setLoading(true);
      fetchOrderDetail(id)
        .then(setOrder)
        .catch((err) =>
          setError(err instanceof Error ? err.message : "Order not found"),
        )
        .finally(() => setLoading(false));
    }
  }, [user, loadingAuth, id, navigate]);

  const handleReorder = async () => {
    if (!order) return;
    setReordering(true);
    try {
      await reorderOrderRequest(order.id);
      await refreshCart();
      navigate("/cart");
    } finally {
      setReordering(false);
    }
  };

  const handleReturnSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setSubmittingReturn(true);
    setReturnBanner(null);
    try {
      await submitOrderReturnRequest(order.id, {
        reason: returnReason.trim(),
        details: returnDetails.trim() || undefined,
      });
      setReturnDetails("");
      setReturnBanner({
        type: "ok",
        text: "Return / damage claim recorded. RAIS support will review and notify you shortly.",
      });
    } catch (err) {
      setReturnBanner({
        type: "err",
        text:
          err instanceof Error ? err.message : "Could not submit return request",
      });
    } finally {
      setSubmittingReturn(false);
    }
  };

  if (loadingAuth || loading) {
    return <OrderDetailSkeleton />;
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-10">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center space-y-3">
          <h1 className="text-xl font-bold text-[#171717]">
            {error ?? "Order not found"}
          </h1>
          <Link
            to="/orders"
            className="inline-block rounded-lg bg-[#070A11] px-5 py-2.5 text-xs font-bold text-[#E5B842]"
          >
            Back to Order History
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-xs text-slate-500"
      >
        <Link to="/" className="hover:text-[#070A11]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link to="/orders" className="hover:text-[#070A11]">
          Orders
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-[#070A11]">
          {order.orderNumber}
        </span>
      </nav>

      {justPlaced && (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 mt-0.5" />
          <div>
            <h2 className="text-lg font-extrabold text-emerald-950">
              Order Confirmed — {order.orderNumber}
            </h2>
            <p className="mt-1 text-xs text-emerald-900">
              Your order has been confirmed with separate fulfilment tracking for
              packaging and frozen items.
            </p>
          </div>
        </div>
      )}

      <div className="rounded-3xl border border-[#E5E2D8] bg-white p-5 sm:p-8 text-[#171717] shadow-xs dark:border-white/10 dark:bg-[#070A11] dark:text-white flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="text-xs font-bold uppercase tracking-wider text-[#B98916] dark:text-[#E5B842]">
            {formatCustomerTier(order.customerTier)} ·{" "}
            {formatPaymentMethod(order.paymentMethod)}
          </div>
          <h1 className="font-mono-tech text-lg sm:text-3xl font-extrabold tracking-tight whitespace-nowrap">
            {order.orderNumber}
          </h1>
          <div className="text-xs text-[#737373] dark:text-slate-300">
            Placed on {formatIstDateTime(order.createdAt)} · Order:{" "}
            <strong className="text-[#171717] dark:text-white">{formatOrderStatus(order.status)}</strong> · Settlement:{" "}
            <strong className="text-[#171717] dark:text-white">{formatPaymentStatus(order.paymentStatus)}</strong>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to={`/orders/${order.id}/invoice`}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DFDBD0] bg-[#FAF9F6] px-4 py-2.5 text-xs font-bold text-[#171717] hover:border-[#070A11] dark:border-white/25 dark:bg-transparent dark:text-white dark:hover:bg-white/10"
          >
            <FileText className="h-4 w-4 text-[#C59824] dark:text-[#E5B842]" />
            Branded Bill / PDF
          </Link>
          <button
            type="button"
            disabled={reordering}
            onClick={handleReorder}
            className="inline-flex items-center gap-2 rounded-xl bg-[#070A11] px-4 py-2.5 text-xs font-bold text-[#E5B842] hover:bg-slate-900 dark:bg-[#E5B842] dark:text-[#070A11] dark:hover:bg-[#f0c75a] keep-dark-ink cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            {reordering ? "Adding to Cart..." : "Reorder Items"}
          </button>
        </div>
      </div>

      {/* Live Order Lifecycle Stepper */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5">
        {order.status === "CANCELLED" || order.status === "REFUNDED" ? (
          <div className="text-xs font-bold text-rose-700">
            Order status: {formatOrderStatus(order.status)}
          </div>
        ) : (
          (() => {
            const activeIdx = Math.max(
              0,
              ORDER_STEPS.findIndex((s) => s.key === order.status),
            );
            return (
              <ol className="grid grid-cols-5 gap-2">
                {ORDER_STEPS.map((st, idx) => {
                  const done = idx <= activeIdx;
                  return (
                    <li key={st.key} className="space-y-1.5 text-center">
                      <div
                        className={`mx-auto h-2 w-full rounded-full ${
                          done ? "bg-[#E5B842]" : "bg-slate-200"
                        }`}
                      />
                      <span
                        className={`block text-[10px] sm:text-xs font-bold ${
                          done ? "text-[#070A11]" : "text-slate-400"
                        }`}
                      >
                        {st.label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            );
          })()
        )}
      </section>

      {/* Independent Fulfilments */}
      <div className="space-y-5">
        {order.fulfilments.map((ful) => {
          const isFrozen = ful.fulfilmentType === "LOCAL_FROZEN";
          return (
            <section
              key={ful.id}
              className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="inline-flex items-center gap-2 text-sm font-extrabold text-[#070A11]">
                  {isFrozen ? (
                    <Snowflake className="h-5 w-5 text-[#0284C7]" />
                  ) : (
                    <Truck className="h-5 w-5 text-[#C59824]" />
                  )}
                  <span>
                    {isFrozen
                      ? "Local Frozen Cold-Chain Delivery (50 km Rayachoty)"
                      : "Nationwide Packaging Courier Shipment"}
                  </span>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-[#070A11]">
                  Fulfilment Status: {formatFulfilmentStatus(ful.status)}
                </span>
              </div>

              {ful.shipment && (
                <div className="rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-700 flex flex-wrap gap-x-6 gap-y-1">
                  <span>
                    Courier: <strong>{ful.shipment.courierName || "Pending Dispatch"}</strong>
                  </span>
                  <span>
                    AWB / Tracking:{" "}
                    <strong>{ful.shipment.awbNumber || "Pending Label"}</strong>
                  </span>
                  {ful.shipment.weightGrams && (
                    <span>
                      Weight:{" "}
                      <strong>{(ful.shipment.weightGrams / 1000).toFixed(2)} kg</strong>
                    </span>
                  )}
                </div>
              )}

              {ful.localDelivery && (
                <div className="rounded-2xl bg-sky-50/70 p-3.5 text-xs text-sky-950 flex flex-wrap gap-x-6 gap-y-1">
                  <span>
                    Distance from Rayachoty:{" "}
                    <strong>{ful.localDelivery.distanceKm.toFixed(2)} km</strong>
                  </span>
                  <span>
                    Local Dispatch Status:{" "}
                    <strong>
                      {formatFulfilmentStatus(ful.localDelivery.status)}
                    </strong>
                  </span>
                  {ful.localDelivery.deliverySlot && (
                    <span>
                      Slot: <strong>{ful.localDelivery.deliverySlot}</strong>
                    </span>
                  )}
                </div>
              )}

              <div className="divide-y divide-slate-100">
                {ful.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <div className="font-bold text-[#070A11]">
                        {item.productName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.sku} · {item.packSize} ({item.unit}) · Qty:{" "}
                        {item.quantity} × {formatPaiseToInr(item.unitPricePaise)}
                      </div>
                    </div>
                    <div className="font-extrabold text-[#070A11]">
                      {formatPaiseToInr(item.lineTotalPaise)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Address & Totals */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 space-y-2 text-sm">
          <div className="inline-flex items-center gap-2 font-extrabold text-[#070A11]">
            <MapPin className="h-4 w-4 text-[#C59824]" />
            Shipping Address Snapshot
          </div>
          <div className="text-slate-700 font-semibold">
            {order.shippingAddress.recipientName} ({order.shippingAddress.label})
          </div>
          <div className="text-xs text-slate-600 leading-relaxed">
            {formatDedupedAddressLine([
              order.shippingAddress.line1,
              order.shippingAddress.line2,
              order.shippingAddress.city,
              order.shippingAddress.district,
              order.shippingAddress.state,
            ])}{" "}
            – <strong>{order.shippingAddress.pincode}</strong>
            <br />
            Phone: {order.shippingAddress.phone}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 space-y-2.5 text-sm">
          <div className="inline-flex items-center gap-2 font-extrabold text-[#070A11]">
            <Package className="h-4 w-4 text-[#C59824]" />
            Payment &amp; Totals
          </div>
          <dl className="space-y-1.5 text-xs sm:text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Subtotal</dt>
              <dd className="font-bold">{formatPaiseToInr(order.subtotalPaise)}</dd>
            </div>
            {order.discountPaise > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Coupon ({order.couponCode})</dt>
                <dd className="font-bold">
                  -{formatPaiseToInr(order.discountPaise)}
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-slate-600">Shipping &amp; Local Delivery</dt>
              <dd className="font-bold">{formatPaiseToInr(order.shippingPaise)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-[#070A11]">
              <dt>Grand Total</dt>
              <dd>{formatPaiseToInr(order.totalPaise)}</dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Return / Damage Claim Request */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#070A11]">
          <AlertTriangle className="h-4 w-4 text-[#C59824]" />
          Need Help, Replacement or Return?
        </div>
        <p className="text-xs text-slate-600">
          Report transit box damage or thawed frozen goods directly for RAIS team review, or call{" "}
          <a href="tel:9347453135" className="font-bold text-[#070A11] underline">
            9347453135
          </a>
          .
        </p>

        {returnBanner && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${
              returnBanner.type === "ok"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            {returnBanner.text}
          </div>
        )}

        <form onSubmit={handleReturnSubmit} className="grid gap-3 sm:grid-cols-12">
          <select
            aria-label="Return reason"
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
            className="sm:col-span-4 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-[#070A11]"
          >
            <option value="Damaged packaging / leak">Damaged packaging / leak</option>
            <option value="Wrong pack size or item sent">Wrong pack size or item sent</option>
            <option value="Short quantity in carton">Short quantity in carton</option>
            <option value="Frozen cold-chain quality issue">Frozen cold-chain quality issue</option>
            <option value="Other order issue">Other order issue</option>
          </select>
          <input
            type="text"
            value={returnDetails}
            onChange={(e) => setReturnDetails(e.target.value)}
            placeholder="Describe affected SKU & quantity..."
            className="sm:col-span-6 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs text-[#070A11]"
          />
          <button
            type="submit"
            disabled={submittingReturn}
            className="sm:col-span-2 rounded-xl bg-[#070A11] px-4 py-2.5 text-xs font-bold text-[#E5B842] disabled:opacity-50 cursor-pointer"
          >
            {submittingReturn ? "Sending..." : "Submit Request"}
          </button>
        </form>
      </section>
    </div>
  );
}
