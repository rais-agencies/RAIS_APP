import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Clock3,
  Download,
  IndianRupee,
  Package,
  RefreshCw,
  Snowflake,
  Truck,
  UserCheck,
} from "lucide-react";
import {
  formatAuditAction,
  formatCustomerTier,
  formatFulfilmentType,
  formatIstDateTime,
  formatOrderStatus,
  formatPaymentStatus,
  type AdminDashboardSummary,
} from "@rais/shared";
import { AdminLayout } from "../components/AdminLayout";
import { useAuth } from "../context/AuthContext";
import {
  downloadAdminCsv,
  fetchAdminAuditLogs,
  fetchAdminDashboard,
  fetchAdminOrders,
  formatPaiseToInr,
  type AdminOrderListItem,
  type AuditLogEntry,
} from "../lib/api";

export function AdminDashboardPage() {
  const { user, loadingAuth } = useAuth();
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [recentOrders, setRecentOrders] = useState<AdminOrderListItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user || user.role !== "ADMIN") {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [dash, ordRes, logRes] = await Promise.all([
        fetchAdminDashboard(),
        fetchAdminOrders(),
        fetchAdminAuditLogs(8),
      ]);
      setSummary(dash);
      setRecentOrders(ordRes.orders.slice(0, 6));
      setAuditLogs(logRes.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!loadingAuth) {
      void loadData();
    }
  }, [loadingAuth, loadData]);

  const handleExportOrders = async () => {
    try {
      await downloadAdminCsv(
        "/api/v1/admin/reports/orders.csv",
        "rais-orders-report.csv",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    }
  };

  const handleExportProducts = async () => {
    try {
      await downloadAdminCsv(
        "/api/v1/admin/products/export.csv",
        "rais-products-export.csv",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    }
  };

  return (
    <AdminLayout
      title="Operations Overview"
      subtitle="Sales, orders & inventory health"
      actions={
        <>
          <button
            type="button"
            onClick={() => void handleExportOrders()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#070A11] shadow-2xs hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#C59824] dark:text-[#E5B842]" />
            Orders CSV
          </button>
          <button
            type="button"
            onClick={() => void handleExportProducts()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#070A11] shadow-2xs hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
            Products CSV
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5B842] px-3.5 py-2 text-xs font-bold text-[#070A11] hover:bg-[#d6a932]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </>
      }
    >
      {error && (
        <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading || !summary ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Primary KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>TOTAL SALES (NON-CANCELLED)</span>
                <IndianRupee className="h-4 w-4 text-[#C59824]" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#070A11]">
                {formatPaiseToInr(summary.totalSalesPaise)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Across {summary.totalOrders} placed orders
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>PENDING ORDERS</span>
                <Clock3 className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#070A11]">
                {summary.pendingOrders}
              </p>
              <Link
                to="/admin/orders"
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#C59824] hover:underline"
              >
                Dispatch orders <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>RETAIL VS WHOLESALE</span>
                <Package className="h-4 w-4 text-slate-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#070A11]">
                {summary.retailOrders}{" "}
                <span className="text-sm font-semibold text-slate-400">/</span>{" "}
                {summary.wholesaleOrders}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Retail orders / Approved B2B orders
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>PACKAGING VS FROZEN</span>
                <div className="flex items-center gap-1">
                  <Truck className="h-4 w-4 text-amber-600" />
                  <Snowflake className="h-4 w-4 text-sky-600" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#070A11]">
                {summary.packagingOrders}{" "}
                <span className="text-sm font-semibold text-slate-400">/</span>{" "}
                {summary.frozenOrders}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Pan-India Shipments / 50 km Local Frozen
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>ACTIVE CATALOG SKUS</span>
                <Boxes className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#070A11]">
                {summary.activeProductsCount}
              </p>
              <Link
                to="/admin/products"
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#C59824] hover:underline"
              >
                Edit prices & stock <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>LOW-STOCK ALERTS</span>
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#070A11]">
                {summary.lowStockProductsCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Available stock at or below threshold
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:col-span-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>WHOLESALE APPLICATIONS QUEUE</span>
                <UserCheck className="h-4 w-4 text-[#C59824]" />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-2xl font-extrabold text-[#070A11]">
                    {summary.pendingWholesaleCount} Pending Review
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Approve business accounts to unlock server-enforced B2B pricing tiers.
                  </p>
                </div>
                <Link
                  to="/admin/customers"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] hover:bg-slate-900"
                >
                  Open Customers & Approvals
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Lower Detail Panels */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Low-Stock Products */}
            <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-[#070A11]">
                    Low-Stock Inventory Watchlist
                  </h2>
                  <p className="text-xs text-slate-500">
                    Active SKUs needing restock or initial pricing/stock entry
                  </p>
                </div>
                <Link
                  to="/admin/products"
                  className="text-xs font-bold text-[#C59824] hover:underline"
                >
                  All Products
                </Link>
              </div>

              {summary.lowStockItems.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  All active products are currently above their low-stock thresholds.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {summary.lowStockItems.slice(0, 8).map((item) => {
                    const available = item.stockQty - item.reservedQty;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-2.5 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#070A11]">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            SKU: {item.sku} · Threshold: {item.lowStockThreshold}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              available <= 0
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {available} avail
                          </span>
                          <Link
                            to={`/admin/products?q=${encodeURIComponent(item.sku)}`}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Update
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recent Orders */}
            <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-[#070A11]">
                    Recent Orders
                  </h2>
                  <p className="text-xs text-slate-500">
                    Latest Pan-India packaging &amp; local cold-chain orders
                  </p>
                </div>
                <Link
                  to="/admin/orders"
                  className="text-xs font-bold text-[#C59824] hover:underline"
                >
                  Manage All Orders
                </Link>
              </div>

              {recentOrders.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No orders have been placed yet.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {recentOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#070A11]">
                          {ord.orderNumber}{" "}
                          <span className="ml-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                            {formatCustomerTier(ord.customerTier)}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {ord.customerName} · {ord.itemCount} item(s) ·{" "}
                          {ord.fulfilmentTypes
                            .map((t) => formatFulfilmentType(t))
                            .join(" + ")}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-extrabold text-[#070A11]">
                          {formatPaiseToInr(ord.totalPaise)}
                        </p>
                        <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {formatOrderStatus(ord.status)} ·{" "}
                          {formatPaymentStatus(ord.paymentStatus)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Audit History Preview */}
          <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[#070A11]">
                  Recent Admin Audit Trail
                </h2>
                <p className="text-xs text-slate-500">
                  Every price edit, stock adjustment, fulfilment update, and B2B decision is recorded
                </p>
              </div>
              <Link
                to="/admin/settings#audit"
                className="text-xs font-bold text-[#C59824] hover:underline"
              >
                Full Audit Logs
              </Link>
            </div>
            {auditLogs.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No audit events logged yet.
              </p>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="min-w-0 rounded-2xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5 font-bold text-[#070A11]">
                      <span className="truncate">{formatAuditAction(log.action)}</span>
                      <span className="text-[11px] font-normal text-slate-500">
                        {formatIstDateTime(log.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-slate-600">
                      {log.entity_type} · {log.entity_id}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </AdminLayout>
  );
}
