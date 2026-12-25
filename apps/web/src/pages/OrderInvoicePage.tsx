import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, FileSpreadsheet, MessageCircle, Printer } from "lucide-react";
import type { OrderInvoiceData } from "@rais/shared";
import {
  BrandedBillSheet,
  buildBillWhatsAppShareUrl,
} from "../components/BrandedBillSheet";
import { useAuth } from "../context/AuthContext";
import { fetchOrderInvoice } from "../lib/api";

export function OrderInvoicePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, loadingAuth } = useAuth();
  const [invoice, setInvoice] = useState<OrderInvoiceData | null>(null);
  const [showGstOverride, setShowGstOverride] = useState<boolean | undefined>(
    undefined,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loadingAuth && !user) {
      navigate(`/login?next=/orders/${id}/invoice`);
      return;
    }
    if (user && id) {
      setLoading(true);
      fetchOrderInvoice(id)
        .then(setInvoice)
        .catch((err) =>
          setError(err instanceof Error ? err.message : "Could not load invoice"),
        )
        .finally(() => setLoading(false));
    }
  }, [id, user, loadingAuth, navigate]);

  if (loadingAuth || loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="h-72 animate-pulse rounded-2xl bg-white border border-[#EAE9E4]" />
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-700">
          {error ?? "Invoice unavailable"}
        </p>
        <Link
          to={id ? `/orders/${id}` : "/orders"}
          className="inline-block rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842]"
        >
          Back to Order
        </Link>
      </div>
    );
  }

  const gstColumnsActive = showGstOverride ?? invoice.billConfig.showGstColumns;

  return (
    <div className="mx-auto max-w-4xl px-3.5 pt-6 pb-32 sm:px-6 md:pb-10 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        <Link
          to={user?.role === "ADMIN" ? "/admin/orders" : `/orders/${id}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE9E4] bg-white px-3.5 py-2 text-xs font-bold text-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGstOverride(!gstColumnsActive)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition ${
              gstColumnsActive
                ? "border-[#E5B842] bg-[#FBF7EB] text-[#070A11] keep-dark-ink"
                : "border-[#EAE9E4] bg-white text-[#171717]"
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {gstColumnsActive ? "Hide GST Columns" : "Show GST / HSN"}
          </button>

          <a
            href={buildBillWhatsAppShareUrl(invoice)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp Bill
          </a>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      <BrandedBillSheet
        invoice={invoice}
        showGstBreakdownOverride={gstColumnsActive}
      />
    </div>
  );
}
