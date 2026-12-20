import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  Package,
  RefreshCw,
  RotateCcw,
  Snowflake,
} from "lucide-react";
import {
  formatIstDateTime,
  formatOrderStatus,
  formatPaymentStatus,
  type OrderSummary,
} from "@rais/shared";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import {
  fetchOrdersList,
  formatPaiseToInr,
  reorderOrderRequest,
} from "../lib/api";

export function OrdersPage() {
  const navigate = useNavigate();
  const { user, loadingAuth } = useAuth();
  const { refreshCart } = useCart();

  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!loadingAuth && !user) {
      navigate("/login?next=/orders");
      return;
    }
    if (user) {
      setLoading(true);
      fetchOrdersList()
        .then((res) => setOrders(res.orders))
        .finally(() => setLoading(false));
    }
  }, [user, loadingAuth, navigate]);

  const handleReorder = async (orderId: string) => {
    setReorderingId(orderId);
    setNotice(null);
    try {
      const res = await reorderOrderRequest(orderId);
      await refreshCart();
      if (res.skippedItems.length > 0) {
        setNotice(
          `Added ${res.addedCount} item(s) to cart. Skipped ${res.skippedItems.length} unavailable item(s).`,
        );
      }
      navigate("/cart");
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Could not add items to cart",
      );
    } finally {
      setReorderingId(null);
    }
  };

  if (loadingAuth || loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8">
        <div className="h-64 animate-pulse rounded-2xl bg-white border border-[#EAE9E4]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <div className="rounded-2xl bg-[#070A11] p-6 sm:p-8 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Order History</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-300">
            Track nationwide packaging courier shipments and Rayachoty 50 km
            frozen deliveries independently.
          </p>
        </div>
        <Link
          to="/catalog"
          className="rounded-xl bg-[#E5B842] px-4 py-2.5 text-xs font-bold text-[#070A11]"
        >
          Shop Catalogue
        </Link>
      </div>

      {notice && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-950">
          {notice}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="text-lg font-extrabold text-[#070A11]">
            No orders placed yet
          </h2>
          <p className="text-xs text-slate-600">
            Once you place an order, you can view live fulfilment tracking and
            reorder in one click.
          </p>
          <Link
            to="/cart"
            className="inline-block rounded-xl bg-[#070A11] px-5 py-2.5 text-xs font-bold text-[#E5B842]"
          >
            Open Cart
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <article
              key={order.id}
              className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/orders/${order.id}`}
                    className="text-base font-extrabold text-[#070A11] hover:text-[#C59824]"
                  >
                    {order.orderNumber}
                  </Link>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                    {formatOrderStatus(order.status)}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-950">
                    Payment: {formatPaymentStatus(order.paymentStatus)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span>
                    Placed: {formatIstDateTime(order.createdAt, { dateOnly: true })}
                  </span>
                  <span>·</span>
                  <span>
                    {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
                  </span>
                  <span>·</span>
                  <span className="font-bold text-[#070A11]">
                    {formatPaiseToInr(order.totalPaise)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {order.fulfilmentTypes.includes("NATIONAL_PACKAGING") && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-950">
                      <Package className="h-3 w-3" />
                      Packaging Courier
                    </span>
                  )}
                  {order.fulfilmentTypes.includes("LOCAL_FROZEN") && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-900">
                      <Snowflake className="h-3 w-3" />
                      Frozen Local (50 km)
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  disabled={reorderingId === order.id}
                  onClick={() => void handleReorder(order.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-[#070A11] hover:bg-slate-50 cursor-pointer"
                >
                  {reorderingId === order.id ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  Reorder
                </button>
                <Link
                  to={`/orders/${order.id}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842]"
                >
                  Details
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
