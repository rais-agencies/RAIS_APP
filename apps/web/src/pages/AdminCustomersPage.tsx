import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
  ArrowUpRight,
  Ban,
  BookOpen,
  Building2,
  CheckCircle2,
  History,
  PauseCircle,
  RefreshCw,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import {
  formatCustomerTier,
  formatIstDateTime,
  formatOrderStatus,
  formatPaymentStatus,
  formatWholesaleStatus,
  type AdminCustomerRecord,
  type CustomerPriceGroup,
  type OrderSummary,
  type WholesaleApplicationSummary,
} from "@rais/shared";
import { AdminLayout } from "../components/AdminLayout";
import { CustomerLedgerModal } from "../components/CustomerLedgerModal";
import { useAuth } from "../context/AuthContext";
import {
  assignAdminCustomerPriceGroup,
  createAdminPriceGroup,
  decideWholesaleApplication,
  fetchAdminCustomerOrders,
  fetchAdminCustomers,
  fetchAdminPriceGroups,
  fetchAdminWholesaleApplications,
  formatPaiseToInr,
  updateAdminCustomerStatus,
} from "../lib/api";

interface AdminCustomersPageProps {
  defaultTab?: "customers" | "wholesale" | "groups";
}

export function AdminCustomersPage({
  defaultTab = "customers",
}: AdminCustomersPageProps) {
  const { user, loadingAuth } = useAuth();
  const [tab, setTab] = useState<"customers" | "wholesale" | "groups">(
    defaultTab,
  );

  const [customers, setCustomers] = useState<AdminCustomerRecord[]>([]);
  const [apps, setApps] = useState<WholesaleApplicationSummary[]>([]);
  const [priceGroups, setPriceGroups] = useState<CustomerPriceGroup[]>([]);
  const [groupCode, setGroupCode] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupDiscount, setGroupDiscount] = useState("5");
  const [savingGroup, setSavingGroup] = useState(false);
  const [appFilter, setAppFilter] = useState("ALL");
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [historyTarget, setHistoryTarget] = useState<AdminCustomerRecord | null>(
    null,
  );
  const [ledgerTarget, setLedgerTarget] = useState<AdminCustomerRecord | null>(
    null,
  );
  const [customerOrders, setCustomerOrders] = useState<OrderSummary[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadData = useCallback(async () => {
    if (!user || user.role !== "ADMIN") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [custRes, appRes, grpRes] = await Promise.all([
        fetchAdminCustomers(),
        fetchAdminWholesaleApplications(
          appFilter === "ALL" ? undefined : appFilter,
        ),
        fetchAdminPriceGroups(),
      ]);
      setCustomers(custRes.customers);
      setApps(appRes.applications);
      setPriceGroups(grpRes.items);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load customers",
      });
    } finally {
      setLoading(false);
    }
  }, [user, appFilter]);

  useEffect(() => {
    if (!loadingAuth) {
      void loadData();
    }
  }, [loadingAuth, loadData]);

  useEffect(() => {
    if (!historyTarget) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHistoryTarget(null);
    };
    const onCloseOverlay = (event: Event) => {
      event.preventDefault();
      setHistoryTarget(null);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("rais:close-overlay", onCloseOverlay);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("rais:close-overlay", onCloseOverlay);
    };
  }, [historyTarget]);

  const handleWholesaleDecision = async (
    id: string,
    action: "APPROVE" | "REJECT" | "SUSPEND",
  ) => {
    setBusyId(id);
    setBanner(null);
    try {
      await decideWholesaleApplication(id, {
        action,
        reason: reasonDrafts[id]?.trim() || undefined,
      });
      setBanner({
        type: "ok",
        text: `Wholesale application ${action.toLowerCase()}ed cleanly.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Decision failed",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleCustomerStatus = async (c: AdminCustomerRecord) => {
    const next = c.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setBusyId(c.id);
    setBanner(null);
    try {
      await updateAdminCustomerStatus(c.id, next);
      setBanner({
        type: "ok",
        text: `Account ${c.fullName} set to ${next}.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to update account",
      });
    } finally {
      setBusyId(null);
    }
  };

  const openOrderHistory = async (c: AdminCustomerRecord) => {
    setHistoryTarget(c);
    setLoadingHistory(true);
    setCustomerOrders([]);
    try {
      const res = await fetchAdminCustomerOrders(c.id);
      setCustomerOrders(res.orders);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load orders",
      });
    } finally {
      setLoadingHistory(false);
    }
  };

  const pendingCount = apps.filter((a) => a.status === "PENDING").length;

  return (
    <AdminLayout
      title="Customers & Wholesale Approvals"
      subtitle="Inspect retail & B2B customer accounts, review customer order histories, suspend abusive accounts, and approve/reject wholesale applicants."
      actions={
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5B842] px-3.5 py-2 text-xs font-bold text-[#070A11] hover:bg-[#d6a932]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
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

      {/* Sub-navigation */}
      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("customers")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "customers"
              ? "bg-[#070A11] text-[#E5B842]"
              : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Customer Accounts ({customers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("wholesale")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "wholesale"
              ? "bg-[#070A11] text-[#E5B842]"
              : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Wholesale Queue ({pendingCount} Pending)
        </button>
        <button
          type="button"
          onClick={() => setTab("groups")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "groups"
              ? "bg-[#070A11] text-[#E5B842]"
              : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Customer Price Groups ({priceGroups.length})
        </button>
      </div>

      {tab === "groups" ? (
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingGroup(true);
              try {
                await createAdminPriceGroup({
                  code: groupCode.trim(),
                  name: groupName.trim(),
                  defaultDiscountPct: Number(groupDiscount) || 0,
                });
                setGroupCode("");
                setGroupName("");
                setBanner({ type: "ok", text: "Price group created." });
                await loadData();
              } catch (err) {
                setBanner({
                  type: "err",
                  text:
                    err instanceof Error
                      ? err.message
                      : "Could not create price group",
                });
              } finally {
                setSavingGroup(false);
              }
            }}
            className="grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-4"
          >
            <input
              required
              value={groupCode}
              onChange={(e) => setGroupCode(e.target.value.toUpperCase())}
              placeholder="Code (e.g. CAFE_VIP)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2"
            />
            <input
              required
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Display Name"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2"
            />
            <input
              type="number"
              min={0}
              max={50}
              value={groupDiscount}
              onChange={(e) => setGroupDiscount(e.target.value)}
              placeholder="Discount %"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2"
            />
            <button
              type="submit"
              disabled={savingGroup}
              className="rounded-xl bg-[#070A11] px-4 py-2 font-bold text-[#E5B842]"
            >
              {savingGroup ? "Creating..." : "Create Price Group"}
            </button>
          </form>

          <div className="grid gap-3 sm:grid-cols-3">
            {priceGroups.map((g) => (
              <div
                key={g.id}
                className="rounded-2xl border border-slate-200 p-4 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[#070A11]">{g.name}</span>
                  <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-[#9A7110]">
                    -{g.defaultDiscountPct}%
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {g.code} · {g.memberCount ?? 0} member(s)
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : tab === "customers" ? (
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-xl bg-slate-100"
                />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-3 py-3">Role / Tier</th>
                    <th className="px-3 py-3">Business / B2B Status</th>
                    <th className="px-3 py-3">Orders</th>
                    <th className="px-3 py-3">Spent</th>
                    <th className="px-3 py-3">Khata Due</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <p className="font-bold text-[#070A11]">{c.fullName}</p>
                          {c.customerCode && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                              {c.customerCode}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {[c.email, c.phone].filter(Boolean).join(" · ") ||
                            c.id}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {c.role === "ADMIN" ? "Admin" : "Customer"} ·{" "}
                          {formatCustomerTier(c.accountType)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        {c.businessName ? (
                          <div>
                            <p className="font-semibold text-[#070A11]">
                              {c.businessName}
                            </p>
                            <p className="text-[11px]">
                              {c.wholesaleStatus
                                ? formatWholesaleStatus(c.wholesaleStatus)
                                : "—"}
                            </p>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-3 font-bold text-[#070A11]">
                        {c.orderCount}
                      </td>
                      <td className="px-3 py-3 font-bold text-[#070A11]">
                        {formatPaiseToInr(c.totalSpentPaise)}
                      </td>
                      <td className="px-3 py-3 font-mono font-bold">
                        {(c.outstandingDuePaise ?? 0) > 0 ? (
                          <span className="text-rose-700">
                            {formatPaiseToInr(c.outstandingDuePaise ?? 0)}
                          </span>
                        ) : (
                          <span className="text-emerald-700">₹0</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            c.status === "ACTIVE"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {c.status === "ACTIVE"
                            ? "Active"
                            : c.status === "SUSPENDED"
                              ? "Suspended"
                              : c.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {priceGroups.length > 0 && c.role !== "ADMIN" && (
                            <select
                              aria-label={`Assign price group for ${c.fullName}`}
                              defaultValue=""
                              onChange={async (e) => {
                                const val = e.target.value || null;
                                try {
                                  await assignAdminCustomerPriceGroup(c.id, val);
                                  setBanner({
                                    type: "ok",
                                    text: `Updated price group for ${c.fullName}.`,
                                  });
                                  await loadData();
                                } catch (err) {
                                  setBanner({
                                    type: "err",
                                    text:
                                      err instanceof Error
                                        ? err.message
                                        : "Group assignment failed",
                                  });
                                }
                              }}
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-700"
                            >
                              <option value="">Assign Group...</option>
                              {priceGroups.map((pg) => (
                                <option key={pg.id} value={pg.id}>
                                  {pg.code} (-{pg.defaultDiscountPct}%)
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={() => setLedgerTarget(c)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5B842] bg-[#FBF7EB] px-2.5 py-1 text-[11px] font-bold text-[#070A11] hover:bg-[#f5ebd0] cursor-pointer"
                          >
                            <BookOpen className="h-3 w-3 text-[#9A7110]" />
                            Khata
                          </button>
                          <button
                            type="button"
                            onClick={() => void openOrderHistory(c)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <History className="h-3 w-3" />
                            Orders
                          </button>
                          {c.id !== user?.id && (
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() => void handleToggleCustomerStatus(c)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                c.status === "ACTIVE"
                                  ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                                  : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              }`}
                            >
                              {c.status === "ACTIVE" ? (
                                <>
                                  <Ban className="h-3 w-3" />
                                  Suspend
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3 w-3" />
                                  Activate
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {["ALL", "PENDING", "APPROVED", "REJECTED", "SUSPENDED"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setAppFilter(st)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                  appFilter === st
                    ? "bg-[#070A11] text-[#E5B842]"
                    : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {apps.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No wholesale applications found for filter {appFilter}.
            </div>
          ) : (
            <div className="grid gap-4">
              {apps.map((app) => (
                <div
                  key={app.id}
                  className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#C59824]" />
                        <h3 className="text-base font-extrabold text-[#070A11]">
                          {app.businessName}
                        </h3>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                          {app.businessType.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Contact: {app.contactPerson} · {app.mobile}
                        {app.email ? ` · ${app.email}` : ""} · PIN:{" "}
                        <span className="font-bold">{app.pincode}</span>
                        {app.gstNumber ? ` · GST: ${app.gstNumber}` : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {app.businessAddress}
                      </p>
                      {app.verificationNotes && (
                        <p className="mt-1 text-xs italic text-slate-500">
                          Notes: {app.verificationNotes}
                        </p>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        app.status === "APPROVED"
                          ? "bg-emerald-100 text-emerald-800"
                          : app.status === "PENDING"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {formatWholesaleStatus(app.status)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={reasonDrafts[app.id] ?? ""}
                      onChange={(e) =>
                        setReasonDrafts((prev) => ({
                          ...prev,
                          [app.id]: e.target.value,
                        }))
                      }
                      placeholder="Review note or rejection/suspension reason..."
                      className="min-w-[220px] flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyId === app.id || app.status === "APPROVED"}
                      onClick={() =>
                        void handleWholesaleDecision(app.id, "APPROVE")
                      }
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {app.status === "APPROVED" ? "Approved" : "Approve"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === app.id || app.status === "REJECTED"}
                      onClick={() =>
                        void handleWholesaleDecision(app.id, "REJECT")
                      }
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyId === app.id || app.status === "SUSPENDED"}
                      onClick={() =>
                        void handleWholesaleDecision(app.id, "SUSPEND")
                      }
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <PauseCircle className="h-3.5 w-3.5" />
                      Suspend
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Customer Orders Modal */}
      {historyTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Order History for ${historyTarget.fullName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setHistoryTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[#070A11]">
                  Order History: {historyTarget.fullName}
                </h2>
                <p className="text-xs text-slate-500">
                  {historyTarget.orderCount} completed/active orders ·{" "}
                  {formatPaiseToInr(historyTarget.totalSpentPaise)} total
                </p>
              </div>
              <button
                type="button"
                aria-label="Close order history"
                onClick={() => setHistoryTarget(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loadingHistory ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Loading orders...
              </p>
            ) : customerOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                This customer has not placed any orders yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 text-xs">
                {customerOrders.map((o) => (
                  <li key={o.id}>
                    <Link
                      to={`/admin/orders?orderId=${encodeURIComponent(o.id)}`}
                      onClick={() => setHistoryTarget(null)}
                      className="flex items-center justify-between gap-3 rounded-xl px-2 py-3 hover:bg-slate-50"
                    >
                      <div>
                        <p className="inline-flex items-center gap-1 font-bold text-[#070A11]">
                          <span>{o.orderNumber}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#C59824]" />
                        </p>
                        <p className="text-slate-500">
                          {formatIstDateTime(o.createdAt)} · {o.itemCount}{" "}
                          item(s) · {formatOrderStatus(o.status)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-extrabold text-[#070A11]">
                          {formatPaiseToInr(o.totalPaise)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatPaymentStatus(o.paymentStatus)}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {ledgerTarget && (
        <CustomerLedgerModal
          customer={ledgerTarget}
          onClose={() => setLedgerTarget(null)}
          onUpdated={loadData}
        />
      )}
    </AdminLayout>
  );
}
