import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, Printer } from "lucide-react";
import {
  formatCustomerTier,
  formatIstDateTime,
  formatPaymentMethod,
  formatPaymentStatus,
  type OrderInvoiceData,
} from "@rais/shared";
import { useAuth } from "../context/AuthContext";
import { fetchOrderInvoice, formatPaiseToInr } from "../lib/api";

export function OrderInvoicePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, loadingAuth } = useAuth();
  const [invoice, setInvoice] = useState<OrderInvoiceData | null>(null);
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

  return (
    <div className="mx-auto max-w-4xl px-3.5 py-6 sm:px-6 space-y-4">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link
          to={`/orders/${id}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE9E4] bg-white px-3.5 py-2 text-xs font-bold text-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Order
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5" />
          Print / Save PDF
        </button>
      </div>

      {/* White Printable Invoice Sheet (Keep Light Styling Always) */}
      <article className="keep-light-photo rounded-3xl border border-[#EAE9E4] bg-white p-6 sm:p-10 text-[#171717] shadow-xs space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A7110]">
              Tax Invoice · Retail / Supply Summary
            </div>
            <h1 className="text-2xl font-extrabold text-[#070A11]">
              {invoice.seller.name}
            </h1>
            <p className="text-xs text-slate-600 max-w-sm">
              {invoice.seller.address}
              <br />
              Phone: {invoice.seller.phone} · Place of Origin: {invoice.seller.state}
            </p>
          </div>
          <div className="text-left sm:text-right text-xs space-y-1">
            <div>
              Invoice No: <strong className="text-[#070A11]">{invoice.invoiceNumber}</strong>
            </div>
            <div>
              Order No: <strong className="text-[#070A11]">{invoice.orderNumber}</strong>
            </div>
            <div className="text-slate-600">
              Issued: {formatIstDateTime(invoice.issuedAt)}
            </div>
            <div className="text-slate-600">
              {formatPaymentMethod(invoice.paymentMethod)} ·{" "}
              {formatPaymentStatus(invoice.paymentStatus)}
            </div>
          </div>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 rounded-2xl bg-slate-50 p-4 text-xs">
          <div className="space-y-1">
            <div className="font-extrabold uppercase tracking-wider text-slate-500">
              Billed &amp; Shipped To
            </div>
            <div className="font-bold text-[#070A11]">{invoice.buyer.name}</div>
            <div className="text-slate-700">{invoice.buyer.addressLine}</div>
            <div className="text-slate-600">
              PIN: {invoice.buyer.pincode} · State: {invoice.buyer.state} · Ph:{" "}
              {invoice.buyer.phone}
            </div>
          </div>
          <div className="space-y-1 sm:text-right">
            <div className="font-extrabold uppercase tracking-wider text-slate-500">
              Supply Classification
            </div>
            <div className="font-bold text-[#070A11]">
              {formatCustomerTier(invoice.buyer.customerTier)} Pricing
            </div>
            <div className="text-slate-600">
              {invoice.isInterState
                ? "Inter-State Supply (IGST Included)"
                : "Intra-State AP Supply (CGST + SGST Included)"}
            </div>
          </div>
        </section>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-2 pr-3">Item &amp; HSN</th>
                <th className="py-2 px-2">Qty</th>
                <th className="py-2 px-2">Rate</th>
                <th className="py-2 px-2">Taxable</th>
                <th className="py-2 px-2">
                  {invoice.isInterState ? "IGST" : "CGST + SGST"}
                </th>
                <th className="py-2 pl-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.items.map((it) => (
                <tr key={`${it.sku}-${it.qty}`}>
                  <td className="py-3 pr-3">
                    <div className="font-bold text-[#070A11]">{it.name}</div>
                    <div className="text-[11px] text-slate-500">
                      SKU {it.sku} · HSN {it.hsnCode} ·{" "}
                      {(it.gstRateBps / 100).toFixed(0)}% GST
                    </div>
                  </td>
                  <td className="py-3 px-2 font-semibold">
                    {it.qty} {it.unit}
                  </td>
                  <td className="py-3 px-2">{formatPaiseToInr(it.ratePaise)}</td>
                  <td className="py-3 px-2">{formatPaiseToInr(it.taxablePaise)}</td>
                  <td className="py-3 px-2">
                    {invoice.isInterState
                      ? formatPaiseToInr(it.igstPaise)
                      : `${formatPaiseToInr(it.cgstPaise)} + ${formatPaiseToInr(it.sgstPaise)}`}
                  </td>
                  <td className="py-3 pl-2 text-right font-extrabold text-[#070A11]">
                    {formatPaiseToInr(it.lineTotalPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-slate-200 pt-5 text-xs">
          <div className="text-slate-500 space-y-1 max-w-sm">
            <p>
              All unit rates include applicable Indian GST per item HSN code.
            </p>
            <p>RAIS Agencies customer helpdesk: 9347453135.</p>
          </div>
          <dl className="w-full sm:w-72 space-y-1.5">
            <div className="flex justify-between">
              <dt className="text-slate-600">Taxable Value</dt>
              <dd className="font-semibold">
                {formatPaiseToInr(invoice.totals.taxableTotalPaise)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Included GST</dt>
              <dd className="font-semibold">
                {formatPaiseToInr(invoice.totals.includedTaxTotalPaise)}
              </dd>
            </div>
            {invoice.totals.discountPaise > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Coupon Discount</dt>
                <dd className="font-bold">
                  -{formatPaiseToInr(invoice.totals.discountPaise)}
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-slate-600">Shipping &amp; Cold-Chain</dt>
              <dd className="font-semibold">
                {formatPaiseToInr(invoice.totals.shippingPaise)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-[#070A11]">
              <dt>Grand Total</dt>
              <dd>{formatPaiseToInr(invoice.totals.grandTotalPaise)}</dd>
            </div>
          </dl>
        </footer>
      </article>
    </div>
  );
}
