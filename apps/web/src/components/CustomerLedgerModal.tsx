import { useEffect, useState, type FormEvent } from "react";
import { BookOpen, PlusCircle, X } from "lucide-react";
import {
  formatIstDateTime,
  type AdminCustomerRecord,
  type CustomerLedgerSummary,
} from "@rais/shared";
import {
  fetchAdminCustomerLedger,
  formatPaiseToInr,
  recordAdminCustomerLedgerEntry,
  updateAdminCustomerCode,
} from "../lib/api";

interface CustomerLedgerModalProps {
  customer: AdminCustomerRecord;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

export function CustomerLedgerModal({
  customer,
  onClose,
  onUpdated,
}: CustomerLedgerModalProps) {
  const [ledger, setLedger] = useState<CustomerLedgerSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [codeDraft, setCodeDraft] = useState(customer.customerCode ?? "");
  const [entryType, setEntryType] = useState<
    "PAYMENT_RECEIVED" | "OPENING_BALANCE" | "CREDIT_ADJUSTMENT"
  >("PAYMENT_RECEIVED");
  const [amountInr, setAmountInr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  const loadLedger = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminCustomerLedger(customer.id);
      setLedger(res);
      setCodeDraft(res.customerCode ?? "");
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load Khata ledger",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLedger();
  }, [customer.id]);

  const handleSaveCode = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await updateAdminCustomerCode(customer.id, codeDraft);
      setCodeDraft(res.customerCode);
      setMsg({ type: "ok", text: `Updated customer code to ${res.customerCode}.` });
      await loadLedger();
      await onUpdated();
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Could not update code",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddEntry = async (e: FormEvent) => {
    e.preventDefault();
    const num = Number(amountInr);
    if (!Number.isFinite(num) || num <= 0) {
      setMsg({ type: "err", text: "Enter a valid positive amount in ₹." });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await recordAdminCustomerLedgerEntry(customer.id, {
        entryType,
        amountInr: num,
        note: note.trim(),
      });
      setLedger(res);
      setAmountInr("");
      setNote("");
      setMsg({ type: "ok", text: "Khata ledger entry recorded cleanly." });
      await onUpdated();
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save entry",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Khata Ledger for ${customer.fullName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[#C59824]" />
            <div>
              <h2 className="text-base font-extrabold text-[#070A11]">
                Khata Ledger &amp; Bill Code: {customer.businessName || customer.fullName}
              </h2>
              <p className="text-xs text-slate-500">
                Manage customer code (e.g. CUST-0049), prior due opening balances, and payments
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Khata ledger"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {msg && (
          <div
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
              msg.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {msg.text}
          </div>
        )}

        {loading || !ledger ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Loading Khata ledger...
          </div>
        ) : (
          <>
            {/* Totals Banner */}
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-slate-500">Unpaid Orders</div>
                <div className="mt-1 font-mono text-base font-extrabold text-[#070A11]">
                  {formatPaiseToInr(ledger.unpaidOrdersPaise)}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-slate-500">Khata Adjustments Net</div>
                <div className="mt-1 font-mono text-base font-extrabold text-[#070A11]">
                  {ledger.ledgerNetPaise >= 0 ? "+" : "-"}
                  {formatPaiseToInr(Math.abs(ledger.ledgerNetPaise))}
                </div>
              </div>
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5">
                <div className="text-rose-700 font-bold">Total Balance Due</div>
                <div className="mt-1 font-mono text-base font-extrabold text-rose-700">
                  {formatPaiseToInr(ledger.totalOutstandingPaise)}
                </div>
              </div>
            </div>

            {/* Customer Bill Code Editor */}
            <form
              onSubmit={handleSaveCode}
              className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
            >
              <label className="font-bold text-slate-700">
                Bill Customer Code:
              </label>
              <input
                required
                value={codeDraft}
                onChange={(e) => setCodeDraft(e.target.value.toUpperCase())}
                placeholder="CUST-0049"
                className="flex-1 min-w-[140px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-mono font-bold uppercase"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-[#070A11] px-4 py-1.5 font-bold text-[#E5B842] cursor-pointer"
              >
                Save Code
              </button>
            </form>

            {/* Record Payment or Prior Due Adjustment */}
            <form
              onSubmit={handleAddEntry}
              className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs"
            >
              <div className="flex items-center gap-1.5 font-extrabold text-[#070A11]">
                <PlusCircle className="h-4 w-4 text-[#C59824]" />
                <span>Record Khata Entry (Settlement or Opening Due)</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <select
                  value={entryType}
                  onChange={(e) =>
                    setEntryType(
                      e.target.value as
                        | "PAYMENT_RECEIVED"
                        | "OPENING_BALANCE"
                        | "CREDIT_ADJUSTMENT",
                    )
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold"
                >
                  <option value="PAYMENT_RECEIVED">
                    Payment Received (- Reduces Due)
                  </option>
                  <option value="OPENING_BALANCE">
                    Opening Balance (+ Adds Prior Due)
                  </option>
                  <option value="CREDIT_ADJUSTMENT">
                    Manual Debit Adjustment (+ Adds Due)
                  </option>
                </select>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="1"
                  value={amountInr}
                  onChange={(e) => setAmountInr(e.target.value)}
                  placeholder="Amount ₹ (e.g. 5000)"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono"
                />
                <input
                  required
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="UPI / Cash note (e.g. Settled via PhonePe)"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-[#E5B842] px-4 py-2 font-extrabold text-[#070A11] hover:bg-[#d6a932] cursor-pointer"
                >
                  {busy ? "Recording..." : "Record Khata Entry"}
                </button>
              </div>
            </form>

            {/* Recent Ledger Entries */}
            <div className="space-y-2 text-xs">
              <div className="font-extrabold uppercase tracking-wider text-slate-500">
                Ledger History ({ledger.entries.length})
              </div>
              {ledger.entries.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-center text-slate-500">
                  No manual Khata entries recorded yet.
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 rounded-2xl border border-slate-200">
                  {ledger.entries.map((entry) => {
                    const isCreditPayment = entry.amountPaise < 0;
                    return (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5"
                      >
                        <div>
                          <div className="font-bold text-[#070A11]">
                            {entry.entryType.replaceAll("_", " ")}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {entry.note} · {formatIstDateTime(entry.createdAt)}
                          </div>
                        </div>
                        <div
                          className={`font-mono font-extrabold whitespace-nowrap ${
                            isCreditPayment ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {isCreditPayment ? "-" : "+"}
                          {formatPaiseToInr(Math.abs(entry.amountPaise))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
