import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
  CheckCircle2,
  ClipboardList,
  Lock,
  PauseCircle,
  RefreshCw,
  Shield,
  XCircle,
} from "lucide-react";
import type { WholesaleApplicationSummary } from "@rais/shared";
import { useAuth } from "../context/AuthContext";
import {
  decideWholesaleApplication,
  fetchAdminAuditLogs,
  fetchAdminWholesaleApplications,
  type AuditLogEntry,
} from "../lib/api";

export function AdminWholesalePage() {
  const { user, loadingAuth } = useAuth();

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [applications, setApplications] = useState<
    WholesaleApplicationSummary[]
  >([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user || user.role !== "ADMIN") {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [appsRes, logsRes] = await Promise.all([
        fetchAdminWholesaleApplications(
          statusFilter === "ALL" ? undefined : statusFilter,
        ),
        fetchAdminAuditLogs(20),
      ]);
      setApplications(appsRes.applications);
      setAuditLogs(logsRes.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin queue");
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter]);

  useEffect(() => {
    if (!loadingAuth) {
      void loadData();
    }
  }, [loadingAuth, loadData]);

  const handleDecision = async (
    id: string,
    action: "APPROVE" | "REJECT" | "SUSPEND",
  ) => {
    setBusyId(id);
    setError(null);
    try {
      await decideWholesaleApplication(id, {
        action,
        reason: reasonDrafts[id]?.trim() || undefined,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed");
    } finally {
      setBusyId(null);
    }
  };

  if (loadingAuth) {
    return (
      <div className="h-64 animate-pulse rounded-3xl bg-white border border-slate-200" />
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center space-y-4">
        <Lock className="mx-auto h-10 w-10 text-[#C59824]" />
        <h1 className="text-xl font-extrabold text-[#070A11]">
          Administrator Access Required
        </h1>
        <p className="text-sm text-slate-600">
          Sign in with an active RAIS administrator account to approve, reject,
          or suspend wholesale business accounts.
        </p>
        <Link
          to="/login?next=/admin/wholesale"
          className="inline-block rounded-xl bg-[#070A11] px-5 py-3 text-xs font-bold text-[#E5B842]"
        >
          Sign In as Administrator
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="rounded-3xl bg-[#070A11] p-6 sm:p-8 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#E5B842]/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#E5B842]">
            <Shield className="h-3.5 w-3.5" />
            RAIS Admin · Stage 3 Wholesale Control
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold">
            Wholesale Account Approvals &amp; Audit Trail
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-xs font-bold text-white hover:bg-white/10 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {["ALL", "PENDING", "APPROVED", "REJECTED", "SUSPENDED"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              statusFilter === st
                ? "bg-[#070A11] text-[#E5B842]"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
        >
          {error}
        </div>
      )}

      {/* Applications List */}
      {loading ? (
        <div className="h-48 animate-pulse rounded-3xl bg-white border border-slate-200" />
      ) : applications.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No wholesale applications matching filter {statusFilter}.
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <div
              key={app.id}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold text-[#070A11]">
                      {app.businessName}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        app.status === "APPROVED"
                          ? "bg-emerald-100 text-emerald-900"
                          : app.status === "PENDING"
                            ? "bg-amber-100 text-amber-950"
                            : "bg-rose-100 text-rose-900"
                      }`}
                    >
                      {app.status}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {app.businessType}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Contact: <strong>{app.contactPerson}</strong> · Mobile:{" "}
                    <strong>{app.mobile}</strong>
                    {app.email ? ` · ${app.email}` : ""}
                  </p>
                </div>

                <div className="text-right text-[11px] text-slate-500">
                  <div>ID: {app.id}</div>
                  <div>Submitted: {app.createdAt.slice(0, 10)}</div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 rounded-2xl bg-slate-50 p-4 text-xs">
                <div>
                  <div className="text-slate-500">Address &amp; PIN</div>
                  <div className="font-semibold text-[#070A11]">
                    {app.businessAddress} ({app.pincode})
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">GST Number</div>
                  <div className="font-semibold text-[#070A11]">
                    {app.gstNumber || "Not provided"}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Verification Notes</div>
                  <div className="font-semibold text-[#070A11]">
                    {app.verificationNotes || "None"}
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                <input
                  type="text"
                  value={reasonDrafts[app.id] ?? ""}
                  onChange={(e) =>
                    setReasonDrafts((prev) => ({
                      ...prev,
                      [app.id]: e.target.value,
                    }))
                  }
                  placeholder="Optional approval / rejection / suspension note"
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs focus:border-[#070A11] focus:bg-white focus:outline-none"
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === app.id || app.status === "APPROVED"}
                    onClick={() => handleDecision(app.id, "APPROVE")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busyId === app.id || app.status === "REJECTED"}
                    onClick={() => handleDecision(app.id, "REJECT")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-40 cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={busyId === app.id || app.status === "SUSPENDED"}
                    onClick={() => handleDecision(app.id, "SUSPEND")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    Suspend
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Audit Logs */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#070A11]">
          <ClipboardList className="h-4 w-4 text-[#C59824]" />
          Recent Audit Logs
        </div>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500">No audit entries yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Actor Role</th>
                  <th className="py-2 pr-3">Entity</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 text-slate-500 whitespace-nowrap">
                      {log.created_at.slice(0, 19).replace("T", " ")}
                    </td>
                    <td className="py-2 pr-3 font-bold text-[#070A11]">
                      {log.action}
                    </td>
                    <td className="py-2 pr-3">{log.actor_role}</td>
                    <td className="py-2 pr-3">
                      {log.entity_type} ({log.entity_id})
                    </td>
                    <td className="py-2 font-mono text-[11px] text-slate-600 max-w-xs truncate">
                      {log.after_json ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
