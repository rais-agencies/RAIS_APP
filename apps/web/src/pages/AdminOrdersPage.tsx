import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  CheckCircle2,
  Download,
  FileText,
  MapPin,
  Search,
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
  type OrderFulfilmentView,
  type OrderReturnRequestItem,
} from "@rais/shared";
import { AdminLayout } from "../components/AdminLayout";
import { useAuth } from "../context/AuthContext";
import {
  downloadAdminCsv,
  fetchAdminOrderDetail,
  fetchAdminOrders,
  fetchAdminReturns,
  formatPaiseToInr,
  updateAdminFrozenFulfilment,
  updateAdminOrderPayment,
  updateAdminOrderStatus,
  updateAdminPackagingFulfilment,
  updateAdminReturnStatus,
  type AdminOrderListItem,
} from "../lib/api";

interface FulfilmentDraft {
  status: string;
  courierName: string;
  awbNumber: string;
  trackingUrl: string;
  deliverySlot: string;
  driverName: string;
  driverPhone: string;
}

export function AdminOrdersPage() {
  const { user, loadingAuth } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedOrderId = searchParams.get("orderId");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [tierFilter, setTierFilter] = useState("ALL");
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");

  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(
    requestedOrderId,
  );
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [orderStatusDraft, setOrderStatusDraft] = useState("PENDING");
  const [orderNotesDraft, setOrderNotesDraft] = useState("");
  const [restoreInventory, setRestoreInventory] = useState(true);
  const [paymentStatusDraft, setPaymentStatusDraft] = useState("PENDING");
  const [paymentRefDraft, setPaymentRefDraft] = useState("");
  const [fulDrafts, setFulDrafts] = useState<Record<string, FulfilmentDraft>>(
    {},
  );

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [returnsQueue, setReturnsQueue] = useState<OrderReturnRequestItem[]>(
    [],
  );
  const [activeTab, setActiveTab] = useState<"orders" | "returns">("orders");
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const hydrateDetailDrafts = (d: OrderDetail) => {
    setDetail(d);
    setOrderStatusDraft(d.status);
    setOrderNotesDraft(d.notes ?? "");
    setPaymentStatusDraft(d.paymentStatus);
    setPaymentRefDraft("");

    const nextFul: Record<string, FulfilmentDraft> = {};
    for (const f of d.fulfilments) {
      nextFul[f.id] = {
        status: f.status,
        courierName: f.shipment?.courierName ?? "",
        awbNumber: f.shipment?.awbNumber ?? "",
        trackingUrl: f.shipment?.trackingUrl ?? "",
        deliverySlot: f.localDelivery?.deliverySlot ?? "",
        driverName: f.localDelivery?.driverName ?? "",
        driverPhone: f.localDelivery?.driverPhone ?? "",
      };
    }
    setFulDrafts(nextFul);
  };

  const loadOrderDetail = useCallback(async (orderId: string) => {
    setLoadingDetail(true);
    try {
      const d = await fetchAdminOrderDetail(orderId);
      hydrateDetailDrafts(d);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load order",
      });
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    if (!user || user.role !== "ADMIN") {
      setLoadingList(false);
      return;
    }
    setLoadingList(true);
    try {
      const [res, retRes] = await Promise.all([
        fetchAdminOrders({
          status: statusFilter,
          paymentStatus: paymentFilter,
          tier: tierFilter,
          q: q.trim() || undefined,
        }),
        fetchAdminReturns(),
      ]);
      setOrders(res.orders);
      setReturnsQueue(retRes.items);
      const preferredId = requestedOrderId ?? selectedId;
      const matched =
        preferredId && res.orders.some((o) => o.id === preferredId)
          ? preferredId
          : null;
      if (res.orders.length > 0) {
        const nextId = matched ?? res.orders[0]!.id;
        if (nextId !== selectedId || !detail) {
          setSelectedId(nextId);
          void loadOrderDetail(nextId);
        }
      } else {
        setSelectedId(null);
        setDetail(null);
      }
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load orders",
      });
    } finally {
      setLoadingList(false);
    }
  }, [user, statusFilter, paymentFilter, tierFilter, q, selectedId, requestedOrderId, detail, loadOrderDetail]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(qInput);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [qInput]);

  useEffect(() => {
    if (!loadingAuth) {
      void loadOrders();
    }
  }, [loadingAuth, loadOrders]);

  const handleSelectOrder = (id: string) => {
    setSelectedId(id);
    setBanner(null);
    void loadOrderDetail(id);
  };

  const handleSaveOrderStatus = async () => {
    if (!detail) return;
    setBusyAction("status");
    setBanner(null);
    try {
      await updateAdminOrderStatus(detail.id, {
        status: orderStatusDraft,
        notes: orderNotesDraft.trim() || undefined,
        restoreInventory,
      });
      setBanner({
        type: "ok",
        text: `Updated order ${detail.orderNumber} status to ${formatOrderStatus(orderStatusDraft)}.`,
      });
      await Promise.all([loadOrders(), loadOrderDetail(detail.id)]);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Status update failed",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSavePaymentStatus = async () => {
    if (!detail) return;
    setBusyAction("payment");
    setBanner(null);
    try {
      await updateAdminOrderPayment(detail.id, {
        paymentStatus: paymentStatusDraft,
        referenceNote: paymentRefDraft.trim() || undefined,
      });
      setBanner({
        type: "ok",
        text: `Updated payment status for ${detail.orderNumber} to ${formatPaymentStatus(paymentStatusDraft)}.`,
      });
      await Promise.all([loadOrders(), loadOrderDetail(detail.id)]);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Payment update failed",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveFulfilment = async (f: OrderFulfilmentView) => {
    if (!detail) return;
    const draft = fulDrafts[f.id];
    if (!draft) return;
    setBusyAction(f.id);
    setBanner(null);
    try {
      if (f.fulfilmentType === "NATIONAL_PACKAGING") {
        await updateAdminPackagingFulfilment(f.id, {
          status: draft.status,
          courierName: draft.courierName.trim() || undefined,
          awbNumber: draft.awbNumber.trim() || undefined,
          trackingUrl: draft.trackingUrl.trim() || undefined,
        });
      } else {
        await updateAdminFrozenFulfilment(f.id, {
          status: draft.status,
          deliverySlot: draft.deliverySlot.trim() || undefined,
          driverName: draft.driverName.trim() || undefined,
          driverPhone: draft.driverPhone.trim() || undefined,
        });
      }
      setBanner({
        type: "ok",
        text: `Updated ${
          f.fulfilmentType === "NATIONAL_PACKAGING"
            ? "Packaging Courier"
            : "Local 50 km Frozen"
        } fulfilment to ${formatFulfilmentStatus(draft.status)}.`,
      });
      await Promise.all([loadOrders(), loadOrderDetail(detail.id)]);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Fulfilment update failed",
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <AdminLayout
      title="Orders, Payments & Split Dispatch"
      subtitle="Process customer orders, record verified COD/manual payment settlements or refunds, and dispatch Pan-India Packaging & Local Frozen vans independently."
      actions={
        <button
          type="button"
          onClick={() =>
            void downloadAdminCsv(
              "/api/v1/admin/reports/orders.csv",
              "rais-orders-report.csv",
            )
          }
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5B842] px-3.5 py-2 text-xs font-bold text-[#070A11] hover:bg-[#d6a932]"
        >
          <Download className="h-3.5 w-3.5" />
          Export Orders CSV
        </button>
      }
    >
      {banner && (
        <div
          className={`mb-4 rounded-2xl border px-4 py-3 text-sm ${
            banner.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("orders")}
          className={`rounded-xl px-4 py-2 text-xs font-bold ${
            activeTab === "orders"
              ? "bg-[#070A11] text-[#E5B842]"
              : "border border-slate-300 bg-white text-slate-700"
          }`}
        >
          Orders &amp; Split Dispatch ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("returns")}
          className={`rounded-xl px-4 py-2 text-xs font-bold ${
            activeTab === "returns"
              ? "bg-[#070A11] text-[#E5B842]"
              : "border border-slate-300 bg-white text-slate-700"
          }`}
        >
          Returns &amp; Damage Claims ({returnsQueue.length})
        </button>
      </div>

      {activeTab === "returns" ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
          {returnsQueue.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No return or damage claims submitted yet.
            </p>
          ) : (
            returnsQueue.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-bold text-[#070A11]">
                    {r.orderNumber ?? r.orderId} · {r.reason}
                  </div>
                  {r.details && <div className="text-slate-600">{r.details}</div>}
                  <div className="text-[11px] text-slate-500">
                    Status: <strong>{r.status}</strong> ·{" "}
                    {formatIstDateTime(r.createdAt)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(["APPROVED", "REJECTED", "COMPLETED"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={busyAction === r.id}
                      onClick={async () => {
                        setBusyAction(r.id);
                        try {
                          await updateAdminReturnStatus(r.id, { status: st });
                          setBanner({
                            type: "ok",
                            text: `Return marked ${st}.`,
                          });
                          await loadOrders();
                        } finally {
                          setBusyAction(null);
                        }
                      }}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-50 cursor-pointer"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>
      ) : (
        <>

      {/* Filter Strip */}
      <section className="mb-5 grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder="Order #, customer name, phone..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs"
          />
        </div>
        <select
          aria-label="Filter by order status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Order Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="PROCESSING">Processing</option>
          <option value="PARTIALLY_DISPATCHED">Partially Dispatched</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="REFUNDED">Refunded</option>
        </select>
        <select
          aria-label="Filter by payment status"
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Payment Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="AWAITING_CONFIRMATION">Awaiting Confirmation</option>
          <option value="PAID">Paid</option>
          <option value="FAILED">Failed</option>
          <option value="REFUNDED">Refunded</option>
        </select>
        <select
          aria-label="Filter by customer tier"
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">Retail & Wholesale</option>
          <option value="RETAIL">Retail Only</option>
          <option value="WHOLESALE">Wholesale Only</option>
        </select>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Orders List */}
        <section className="space-y-2.5 lg:col-span-5">
          {loadingList ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))
          ) : orders.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No orders match the current filters.
            </div>
          ) : (
            orders.map((ord) => {
              const active = selectedId === ord.id;
              return (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => handleSelectOrder(ord.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    active
                      ? "border-[#070A11] bg-[#070A11] text-white shadow-sm"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p
                        className={`text-sm font-extrabold ${
                          active ? "text-[#E5B842]" : "text-[#070A11]"
                        }`}
                      >
                        {ord.orderNumber}
                      </p>
                      <p
                        className={`mt-0.5 text-xs ${
                          active ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        {ord.customerName} ·{" "}
                        {formatCustomerTier(ord.customerTier)}
                      </p>
                    </div>
                    <p className="text-sm font-extrabold">
                      {formatPaiseToInr(ord.totalPaise)}
                    </p>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        active
                          ? "bg-white/15 text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {formatOrderStatus(ord.status)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        ord.paymentStatus === "PAID"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {formatPaymentMethod(ord.paymentMethod)}:{" "}
                      {formatPaymentStatus(ord.paymentStatus)}
                    </span>
                    {ord.fulfilmentTypes.map((ft) => (
                      <span
                        key={ft}
                        className={`rounded-full px-2 py-0.5 ${
                          ft === "LOCAL_FROZEN"
                            ? "bg-sky-100 text-sky-800"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {ft === "LOCAL_FROZEN" ? "Frozen" : "Packaging"}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })
          )}
        </section>

        {/* Order Detail & Fulfilment Management */}
        <section className="lg:col-span-7">
          {!selectedId || loadingDetail ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {loadingDetail
                ? "Loading order details..."
                : "Select an order from the list to manage fulfilment, tracking, and payment."}
            </div>
          ) : !detail ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Order not found.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Overview & Address Card */}
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#070A11]">
                      {detail.orderNumber}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Placed {formatIstDateTime(detail.createdAt)} ·{" "}
                      {formatCustomerTier(detail.customerTier)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 text-right">
                    <Link
                      to={`/orders/${detail.id}/invoice`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#070A11] px-3 py-1.5 text-[11px] font-bold text-[#E5B842] hover:bg-slate-900"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Branded Bill / PDF
                    </Link>
                    <p className="text-xl font-extrabold text-[#070A11]">
                      {formatPaiseToInr(detail.totalPaise)}
                    </p>
                    <p className="text-xs text-slate-500">
                      Subtotal {formatPaiseToInr(detail.subtotalPaise)} + Shipping{" "}
                      {formatPaiseToInr(detail.shippingPaise)}
                      {detail.discountPaise > 0
                        ? ` - Discount ${formatPaiseToInr(detail.discountPaise)}`
                        : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-700">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C59824]" />
                  <div>
                    <p className="font-bold text-[#070A11]">
                      {detail.shippingAddress.recipientName} (
                      {detail.shippingAddress.label}) ·{" "}
                      {detail.shippingAddress.phone}
                    </p>
                    <p className="mt-0.5">
                      {formatDedupedAddressLine([
                        detail.shippingAddress.line1,
                        detail.shippingAddress.line2,
                        detail.shippingAddress.city,
                        detail.shippingAddress.district,
                        detail.shippingAddress.state,
                      ])}{" "}
                      –{" "}
                      <span className="font-bold">
                        {detail.shippingAddress.pincode}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Order Status + Payment Controls */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5">
                    <p className="text-xs font-extrabold text-[#070A11] uppercase">
                      Order Workflow Status
                    </p>
                    <select
                      aria-label="Order workflow status"
                      value={orderStatusDraft}
                      onChange={(e) => setOrderStatusDraft(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                    >
                      <option value="PENDING">Pending</option>
                      <option value="CONFIRMED">Confirmed</option>
                      <option value="PROCESSING">Processing</option>
                      <option value="PARTIALLY_DISPATCHED">
                        Partially Dispatched
                      </option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                      <option value="REFUNDED">Refunded</option>
                    </select>
                    <input
                      type="text"
                      value={orderNotesDraft}
                      onChange={(e) => setOrderNotesDraft(e.target.value)}
                      placeholder="Order status note..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    {(orderStatusDraft === "CANCELLED" ||
                      orderStatusDraft === "REFUNDED") && (
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                        <input
                          type="checkbox"
                          checked={restoreInventory}
                          onChange={(e) =>
                            setRestoreInventory(e.target.checked)
                          }
                        />
                        Restore reserved stock back to inventory
                      </label>
                    )}
                    <button
                      type="button"
                      disabled={busyAction === "status"}
                      onClick={() => void handleSaveOrderStatus()}
                      className="w-full rounded-xl bg-[#070A11] py-2 text-xs font-bold text-[#E5B842] disabled:opacity-50"
                    >
                      {busyAction === "status"
                        ? "Updating..."
                        : "Update Order Status"}
                    </button>
                  </div>

                  <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5">
                    <p className="text-xs font-extrabold text-[#070A11] uppercase">
                      Controlled Payment Reconciliation
                    </p>
                    <select
                      aria-label="Admin payment status"
                      value={paymentStatusDraft}
                      onChange={(e) => setPaymentStatusDraft(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                    >
                      <option value="PENDING">Pending</option>
                      <option value="AWAITING_CONFIRMATION">
                        Awaiting Confirmation
                      </option>
                      <option value="PAID">Paid</option>
                      <option value="FAILED">Failed</option>
                      <option value="REFUNDED">Refunded</option>
                      <option value="PARTIALLY_REFUNDED">
                        Partially Refunded
                      </option>
                    </select>
                    <input
                      type="text"
                      value={paymentRefDraft}
                      onChange={(e) => setPaymentRefDraft(e.target.value)}
                      placeholder="Receipt / UPI / Cash ref note..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyAction === "payment"}
                      onClick={() => void handleSavePaymentStatus()}
                      className="w-full rounded-xl border border-[#070A11] bg-white py-2 text-xs font-bold text-[#070A11] hover:bg-slate-50 disabled:opacity-50"
                    >
                      {busyAction === "payment"
                        ? "Saving..."
                        : "Record Payment Status"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Independent Fulfilment Groups */}
              {detail.fulfilments.map((f) => {
                const fd = fulDrafts[f.id] ?? {
                  status: f.status,
                  courierName: "",
                  awbNumber: "",
                  trackingUrl: "",
                  deliverySlot: "",
                  driverName: "",
                  driverPhone: "",
                };
                const isPkg = f.fulfilmentType === "NATIONAL_PACKAGING";
                return (
                  <div
                    key={f.id}
                    className={`rounded-3xl border bg-white p-5 shadow-xs space-y-3 ${
                      isPkg ? "border-amber-200" : "border-sky-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        {isPkg ? (
                          <Truck className="h-5 w-5 text-amber-600" />
                        ) : (
                          <Snowflake className="h-5 w-5 text-sky-600" />
                        )}
                        <div>
                          <h3 className="text-sm font-extrabold text-[#070A11]">
                            {isPkg
                              ? "Packaging Shipment (Pan-India Courier)"
                              : "Local Frozen Dispatch (50 km Cold Chain)"}
                          </h3>
                          <p className="text-xs text-slate-500">
                            Charge: {formatPaiseToInr(f.deliveryChargePaise)}
                            {f.localDelivery
                              ? ` · Distance: ${f.localDelivery.distanceKm.toFixed(1)} km`
                              : ""}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                        {formatFulfilmentStatus(f.status)}
                      </span>
                    </div>

                    {/* Items in this fulfilment */}
                    <ul className="divide-y divide-slate-100 rounded-2xl bg-slate-50 px-3.5 text-xs">
                      {f.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 py-2"
                        >
                          <span className="font-semibold text-[#070A11]">
                            {item.productName} ({item.sku}) × {item.quantity}
                          </span>
                          <span className="font-bold text-slate-700">
                            {formatPaiseToInr(item.lineTotalPaise)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {isPkg ? (
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <label className="text-xs font-semibold text-slate-700">
                          Shipment Status
                          <select
                            value={fd.status}
                            onChange={(e) =>
                              setFulDrafts((prev) => ({
                                ...prev,
                                [f.id]: { ...fd, status: e.target.value },
                              }))
                            }
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          >
                            <option value="PENDING">Pending</option>
                            <option value="PACKED">Packed</option>
                            <option value="DISPATCHED">Dispatched</option>
                            <option value="IN_TRANSIT">In Transit</option>
                            <option value="DELIVERED">Delivered</option>
                            <option value="CANCELLED">Cancelled</option>
                          </select>
                        </label>
                        <label className="text-xs font-semibold text-slate-700">
                          Courier Name
                          <input
                            value={fd.courierName}
                            onChange={(e) =>
                              setFulDrafts((prev) => ({
                                ...prev,
                                [f.id]: { ...fd, courierName: e.target.value },
                              }))
                            }
                            placeholder="e.g. DTDC Express / Delhivery"
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </label>
                        <label className="text-xs font-semibold text-slate-700">
                          AWB / Docket Number
                          <input
                            value={fd.awbNumber}
                            onChange={(e) =>
                              setFulDrafts((prev) => ({
                                ...prev,
                                [f.id]: { ...fd, awbNumber: e.target.value },
                              }))
                            }
                            placeholder="e.g. D48291042"
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </label>
                        <label className="text-xs font-semibold text-slate-700">
                          Tracking URL (Optional)
                          <input
                            value={fd.trackingUrl}
                            onChange={(e) =>
                              setFulDrafts((prev) => ({
                                ...prev,
                                [f.id]: { ...fd, trackingUrl: e.target.value },
                              }))
                            }
                            placeholder="https://..."
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </label>
                      </div>
                    ) : (
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <label className="text-xs font-semibold text-slate-700">
                          Local Dispatch Status
                          <select
                            value={fd.status}
                            onChange={(e) =>
                              setFulDrafts((prev) => ({
                                ...prev,
                                [f.id]: { ...fd, status: e.target.value },
                              }))
                            }
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          >
                            <option value="PENDING">Pending</option>
                            <option value="PACKED">Packed</option>
                            <option value="OUT_FOR_DELIVERY">
                              Out for Delivery
                            </option>
                            <option value="DELIVERED">Delivered</option>
                            <option value="CANCELLED">Cancelled</option>
                          </select>
                        </label>
                        <label className="text-xs font-semibold text-slate-700">
                          Delivery Window / Slot
                          <input
                            value={fd.deliverySlot}
                            onChange={(e) =>
                              setFulDrafts((prev) => ({
                                ...prev,
                                [f.id]: { ...fd, deliverySlot: e.target.value },
                              }))
                            }
                            placeholder="e.g. Same-Day 3PM - 6PM"
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </label>
                        <label className="text-xs font-semibold text-slate-700">
                          Local Van / Rider Name
                          <input
                            value={fd.driverName}
                            onChange={(e) =>
                              setFulDrafts((prev) => ({
                                ...prev,
                                [f.id]: { ...fd, driverName: e.target.value },
                              }))
                            }
                            placeholder="Driver name"
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </label>
                        <label className="text-xs font-semibold text-slate-700">
                          Driver Mobile
                          <input
                            value={fd.driverPhone}
                            onChange={(e) =>
                              setFulDrafts((prev) => ({
                                ...prev,
                                [f.id]: { ...fd, driverPhone: e.target.value },
                              }))
                            }
                            placeholder="10-digit phone"
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </label>
                      </div>
                    )}

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        disabled={busyAction === f.id}
                        onClick={() => void handleSaveFulfilment(f)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {busyAction === f.id
                          ? "Saving..."
                          : isPkg
                            ? "Save Packaging Dispatch"
                            : "Save Local Frozen Dispatch"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
        </>
      )}
    </AdminLayout>
  );
}
