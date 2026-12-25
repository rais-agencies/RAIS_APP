import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  AlertCircle,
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
import { EmptyState } from "../components/EmptyState";
import { OrdersListSkeleton } from "../components/Skeletons";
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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadOrders = useCallback(() => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    fetchOrdersList()
      .then((res) => setOrders(res.orders))
      .catch((err) =>
        setLoadError(
          err instanceof Error ? err.message : "Could not load your orders",
        ),
      )
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    if (!loadingAuth && !user) {
      navigate("/login?next=/orders");
      return;
    }
    if (user) {
      loadOrders();
    }
  }, [user, loadingAuth, navigate, loadOrders]);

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
    return <OrdersListSkeleton />;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <div className="rounded-2xl border border-[#E5E2D8] bg-white p-6 sm:p-8 text-[#171717] shadow-xs dark:border-white/10 dark:bg-[#070A11] dark:text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Order History</h1>
          <p className="mt-1 text-xs sm:text-sm text-[#737373] dark:text-slate-300">
            Track nationwide packaging courier shipments and Rayachoty 50 km
            frozen deliveries independently.
          </p>
        </div>
        <Link
          to="/catalog"
          className="rounded-xl bg-[#070A11] px-4 py-2.5 text-xs font-bold text-[#E5B842] dark:bg-[#E5B842] dark:text-[#070A11] keep-dark-ink"
        >
          Shop Catalogue
        </Link>
      </div>

      {notice && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-950">
          {notice}
        </div>
      )}

      {loadError ? (
        <EmptyState
          icon={AlertCircle}
          tone="error"
          title="Unable to load order history"
          description={loadError}
          primaryAction={{ label: "Try Again", onClick: loadOrders }}
          secondaryAction={{ label: "Browse Catalogue", to: "/catalog" }}
        />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No orders placed yet"
          description="Once you place an order, track Pan-India courier shipments and Rayachoty 50 km cold-chain deliveries or reorder in one tap."
          primaryAction={{ label: "Shop Packaging", to: "/catalog?fulfilment=NATIONAL_PACKAGING" }}
          secondaryAction={{ label: "Shop Frozen Foods", to: "/catalog?fulfilment=LOCAL_FROZEN" }}
        />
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
