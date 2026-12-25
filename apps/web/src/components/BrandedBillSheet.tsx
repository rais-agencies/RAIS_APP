import { useEffect, useState } from "react";
import { Link } from "react-router";
import QRCode from "qrcode";
import {
  CheckCircle2,
  LayoutGrid,
  MessageCircle,
  Play,
  Smartphone,
} from "lucide-react";
import {
  formatIstDateTime,
  type BillSettingsConfig,
  type OrderInvoiceData,
} from "@rais/shared";
import { formatPaiseToInr } from "../lib/api";

interface BrandedBillSheetProps {
  invoice: OrderInvoiceData;
  showGstBreakdownOverride?: boolean;
  configOverride?: BillSettingsConfig;
}

function buildUpiUri(upiId: string, payee: string, paise: number, billNo: string) {
  const amount = (Math.max(0, paise) / 100).toFixed(2);
  const params = new URLSearchParams({
    pa: upiId,
    pn: payee,
    tn: `RAIS Bill ${billNo}`,
    cu: "INR",
  });
  if (paise > 0) {
    params.set("am", amount);
  }
  return `upi://pay?${params.toString()}`;
}

function buildWhatsAppUrl(phoneDigits: string, text: string) {
  const clean = phoneDigits.replace(/[^0-9]/g, "");
  const normalized = clean.length === 10 ? `91${clean}` : clean || "919347453135";
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function BrandedBillSheet({
  invoice,
  showGstBreakdownOverride,
  configOverride,
}: BrandedBillSheetProps) {
  const cfg = configOverride ?? invoice.billConfig;
  const showGstColumns = showGstBreakdownOverride ?? cfg.showGstColumns;

  const [portalQrDataUrl, setPortalQrDataUrl] = useState<string>("");
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string>("");

  const portalTarget = cfg.scanTargetUrl || invoice.seller.websiteUrl || "https://rais-store.pages.dev";
  const upiUri = buildUpiUri(
    invoice.seller.upiId,
    invoice.seller.upiPayeeName,
    invoice.ledger.currentBalanceDuePaise,
    invoice.invoiceNumber,
  );

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(portalTarget, {
      margin: 1,
      width: 192,
      color: { dark: "#070A11", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setPortalQrDataUrl(url);
      })
      .catch(() => {});

    if (cfg.showUpiBox && invoice.ledger.currentBalanceDuePaise > 0) {
      QRCode.toDataURL(upiUri, {
        margin: 1,
        width: 144,
        color: { dark: "#064E3B", light: "#FFFFFF" },
      })
        .then((url) => {
          if (active) setUpiQrDataUrl(url);
        })
        .catch(() => {});
    } else {
      setUpiQrDataUrl("");
    }
    return () => {
      active = false;
    };
  }, [portalTarget, upiUri, cfg.showUpiBox, invoice.ledger.currentBalanceDuePaise]);

  const customerHeadline = invoice.buyer.businessName || invoice.buyer.name;
  const thankYouLine = cfg.thankYouTemplate.replace("{customer}", customerHeadline);
  const stampColor =
    invoice.billStatusStamp === "PAID"
      ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-300"
      : invoice.billStatusStamp === "CANCELLED"
        ? "border-rose-400/70 bg-rose-500/15 text-rose-300"
        : "border-[#38BDF8]/70 bg-[#38BDF8]/15 text-[#7DD3FC]";

  return (
    <article className="branded-bill-sheet keep-light-photo overflow-hidden rounded-[22px] border border-slate-200 bg-white text-[#111827] shadow-[0_20px_55px_-20px_rgba(7,10,17,0.28)]">
      {/* 1. Branded Dark Navy / Gold Header */}
      <header className="bill-dark-band relative bg-gradient-to-br from-[#0A1324] via-[#0E1A30] to-[#08101E] px-5 py-5 sm:px-7 sm:py-6 text-white border-b-[3px] border-[#E5B842]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <img
              src="/icons/rais-logo-sm.webp"
              alt="RAIS Agencies emblem"
              width={56}
              height={56}
              className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-full border-2 border-[#E5B842]/80 bg-[#070A11] object-cover shadow-md"
            />
            <div className="min-w-0 space-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#E5B842]">
                {invoice.seller.name.toUpperCase()}
              </h1>
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em] text-slate-200">
                {invoice.seller.subtitle}
              </p>
              <p className="text-[10.5px] sm:text-[11px] leading-snug text-slate-300">
                {invoice.seller.address}
              </p>
              <p className="text-[10.5px] sm:text-[11px] text-slate-300 flex flex-wrap gap-x-2 gap-y-0.5">
                <span>
                  Order Desk: +91 {invoice.seller.phone}
                  {invoice.seller.secondaryPhone
                    ? ` • ${invoice.seller.secondaryPhone}`
                    : ""}
                </span>
                {invoice.seller.email && (
                  <span> • Email: {invoice.seller.email}</span>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] font-semibold">
                {invoice.seller.websiteUrl && (
                  <span className="text-slate-200">
                    Website:{" "}
                    <span className="text-[#E5B842]">
                      {invoice.seller.websiteUrl.replace(/^https?:\/\//, "")}
                    </span>
                  </span>
                )}
                {invoice.seller.gstNumber && (
                  <span className="font-mono-tech text-slate-300">
                    GSTIN: {invoice.seller.gstNumber}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 self-stretch sm:self-auto justify-between sm:justify-end">
            {/* Tilted Status Stamp */}
            <div className="self-center">
              <span
                className={`font-mono-tech inline-block -rotate-6 rounded-lg border-2 px-3 py-1 text-xs font-extrabold tracking-widest shadow-sm ${stampColor}`}
              >
                {invoice.billStatusStamp}
              </span>
            </div>

            {/* Right Dark Bill Metadata & Highlighted DUE Card */}
            <div className="rounded-xl border border-white/15 bg-[#152238]/90 px-4 py-3 text-right min-w-[175px]">
              <div className="font-mono-tech text-[9.5px] font-bold uppercase tracking-widest text-slate-300">
                {invoice.billType}
              </div>
              <div className="font-mono-tech text-sm font-extrabold text-white">
                #{invoice.invoiceNumber}
              </div>
              <div className="text-[10.5px] text-slate-300 mt-0.5">
                Date: {formatIstDateTime(invoice.issuedAt)}
              </div>
              <div className="mt-1.5 font-mono-tech text-base sm:text-lg font-extrabold text-[#E5B842]">
                {invoice.ledger.currentBalanceDuePaise > 0
                  ? `DUE ${formatPaiseToInr(invoice.ledger.currentBalanceDuePaise)}`
                  : "PAID IN FULL"}
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="bill-paper p-4 sm:p-6 space-y-5 bg-white">
        {/* 2. Billed To + Terms Box */}
        <section className="bill-paper-muted flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs">
          <div className="space-y-0.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Billed To:
            </div>
            <div className="text-sm font-extrabold text-[#0A1324]">
              {customerHeadline}
              {invoice.buyer.phone ? ` • ${invoice.buyer.phone}` : ""}
            </div>
            <div className="text-[11px] text-slate-600">
              <span className="font-mono-tech font-bold text-slate-800">
                Code: {invoice.buyer.customerCode}
              </span>
              {invoice.buyer.addressLine ? ` • ${invoice.buyer.addressLine}` : ""}
              {invoice.buyer.pincode ? ` - ${invoice.buyer.pincode}` : ""}
            </div>
          </div>
          <div className="sm:text-right text-[11px] space-y-0.5 shrink-0">
            <div className="text-slate-600">
              Terms: <strong className="text-[#0A1324]">{invoice.buyer.termsText}</strong>
            </div>
            <div className="text-slate-500">
              {invoice.isInterState ? "Inter-State Supply (IGST)" : "Intra-State AP Supply"}
            </div>
          </div>
        </section>

        {/* 3. Line Items Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#0B1424] text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-white">
                <th className="py-2.5 pl-3 pr-2 w-8">#</th>
                <th className="py-2.5 px-2">Item Description</th>
                <th className="py-2.5 px-2">Unit</th>
                <th className="py-2.5 px-2 text-center">Qty</th>
                <th className="py-2.5 px-2 text-right">Rate (₹)</th>
                {showGstColumns && (
                  <>
                    <th className="py-2.5 px-2">HSN</th>
                    <th className="py-2.5 px-2 text-right">
                      {invoice.isInterState ? "IGST" : "CGST+SGST"}
                    </th>
                  </>
                )}
                <th className="py-2.5 pl-2 pr-3 text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.items.map((it, idx) => (
                <tr key={`${it.sku}-${idx}`} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pl-3 pr-2 font-mono-tech text-slate-500">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="font-bold text-[#0A1324]">{it.name}</div>
                    {showGstColumns && (
                      <div className="text-[10px] text-slate-500">
                        SKU {it.sku} · GST {(it.gstRateBps / 100).toFixed(0)}% incl.
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap">
                    {it.packSize || it.unit}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono-tech font-bold text-[#0A1324]">
                    {it.qty}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono-tech text-slate-700 whitespace-nowrap">
                    {formatPaiseToInr(it.ratePaise)}
                  </td>
                  {showGstColumns && (
                    <>
                      <td className="py-2.5 px-2 font-mono-tech text-[11px] text-slate-600">
                        {it.hsnCode}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-tech text-[11px] text-slate-600 whitespace-nowrap">
                        {invoice.isInterState
                          ? formatPaiseToInr(it.igstPaise)
                          : `${formatPaiseToInr(it.cgstPaise)} + ${formatPaiseToInr(it.sgstPaise)}`}
                      </td>
                    </>
                  )}
                  <td className="py-2.5 pl-2 pr-3 text-right font-mono-tech font-extrabold text-[#0A1324] whitespace-nowrap">
                    {formatPaiseToInr(it.lineTotalPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 4. Bilingual Cross-Sell Strip: Shops like yours also order • మీకు ఉపయోగపడేవి */}
        {cfg.showCrossSell && invoice.crossSellItems.length > 0 && (
          <section className="space-y-2.5 pt-1">
            <h2 className="text-xs font-extrabold text-[#0A1324]">
              {cfg.crossSellTitle}
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {invoice.crossSellItems.map((rec) => (
                <div
                  key={rec.id}
                  className="bill-paper flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs"
                >
                  <Link
                    to={`/products/${rec.slug}`}
                    className="bill-paper-muted h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-slate-50 p-0.5"
                  >
                    <img
                      src={
                        rec.imageUrl || "/assets/placeholders/packaging-spec-view.svg"
                      }
                      alt={rec.name}
                      className="h-full w-full object-contain"
                    />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <Link
                      to={`/products/${rec.slug}`}
                      className="block truncate text-[11px] font-bold text-[#0A1324] hover:underline"
                    >
                      {rec.name}
                    </Link>
                    <div className="text-[10px] text-slate-500 truncate">
                      {rec.packSize} •{" "}
                      <span className="text-emerald-700 font-semibold">In stock</span>
                    </div>
                    <a
                      href={buildWhatsAppUrl(cfg.whatsappNumber, rec.whatsappText)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 hover:underline print:text-emerald-800"
                    >
                      <span>Ask on WhatsApp →</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. Official UPI Settlement Box + Khata Balance Totals */}
        <section className="grid gap-4 sm:grid-cols-12 items-stretch pt-1">
          {/* Left: Official UPI Box */}
          <div className="sm:col-span-7 flex flex-col justify-between space-y-2">
            {cfg.showUpiBox && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/75 p-4">
                <div className="space-y-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                    <Smartphone className="h-3.5 w-3.5" />
                    Official UPI Settlement
                  </div>
                  <div className="font-mono-tech text-base sm:text-lg font-extrabold text-[#0A1324] break-all">
                    {invoice.seller.upiId}
                  </div>
                  <div className="text-[11px] text-slate-700">
                    Payee: <strong className="text-[#0A1324]">{invoice.seller.upiPayeeName}</strong>
                  </div>
                  <div className="text-[10.5px] text-slate-600">
                    GPay • PhonePe • Paytm • BHIM: {invoice.seller.phone}
                  </div>
                  <div className="inline-flex items-center gap-1 pt-0.5 text-[10.5px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    <span>Instant receipt credit on verification</span>
                  </div>
                  {invoice.ledger.currentBalanceDuePaise > 0 && (
                    <div className="pt-1.5 print:hidden">
                      <a
                        href={upiUri}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-800"
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        Pay {formatPaiseToInr(invoice.ledger.currentBalanceDuePaise)} via UPI App
                      </a>
                    </div>
                  )}
                </div>

                {upiQrDataUrl && (
                  <div className="bill-qr-card hidden sm:flex shrink-0 flex-col items-center rounded-lg border border-emerald-200 bg-white p-1.5">
                    <img
                      src={upiQrDataUrl}
                      alt={`UPI QR for ${invoice.seller.upiId}`}
                      className="h-20 w-20"
                    />
                    <span className="font-mono-tech mt-0.5 text-[8.5px] font-extrabold uppercase text-emerald-800">
                      Pay UPI Due
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="text-[11px] text-slate-700 px-0.5">
              Total Due in words:{" "}
              <strong className="text-[#0A1324]">
                {invoice.ledger.totalDueInWords}
              </strong>
            </div>
          </div>

          {/* Right: Bill Total + Previous Due + Current Balance Due */}
          <div className="bill-paper sm:col-span-5 overflow-hidden rounded-xl border border-slate-200 bg-white flex flex-col justify-between">
            <div className="flex items-center justify-between bg-[#0B1424] px-4 py-2.5 text-white">
              <span className="text-[11px] font-extrabold uppercase tracking-wider">
                BILL TOTAL:
              </span>
              <span className="font-mono-tech text-sm sm:text-base font-extrabold">
                {formatPaiseToInr(invoice.ledger.billTotalPaise)}
              </span>
            </div>

            <div className="p-4 space-y-2 text-xs flex-1 flex flex-col justify-between">
              <div className="space-y-1.5">
                {invoice.totals.discountPaise > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon Discount</span>
                    <span className="font-mono-tech font-bold">
                      -{formatPaiseToInr(invoice.totals.discountPaise)}
                    </span>
                  </div>
                )}
                {invoice.totals.shippingPaise > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery &amp; Cold-Chain</span>
                    <span className="font-mono-tech font-semibold">
                      {formatPaiseToInr(invoice.totals.shippingPaise)}
                    </span>
                  </div>
                )}
                {showGstColumns && (
                  <div className="flex justify-between text-slate-600">
                    <span>Included GST ({invoice.isInterState ? "IGST" : "CGST+SGST"})</span>
                    <span className="font-mono-tech font-semibold">
                      {formatPaiseToInr(invoice.totals.includedTaxTotalPaise)}
                    </span>
                  </div>
                )}
                {cfg.showKhataPreviousDue && (
                  <div className="flex justify-between text-amber-800 pt-1 border-t border-slate-100">
                    <span>Previous Due (Overall):</span>
                    <span className="font-mono-tech font-bold">
                      +{formatPaiseToInr(invoice.ledger.previousDuePaise)}
                    </span>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 pt-2.5 flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wide text-rose-700">
                    CURRENT BALANCE DUE:
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Pay by: {formatIstDateTime(invoice.buyer.payByDate, { dateOnly: true })}
                  </div>
                </div>
                <div className="font-mono-tech text-base sm:text-lg font-extrabold text-rose-700 whitespace-nowrap">
                  {formatPaiseToInr(invoice.ledger.currentBalanceDuePaise)}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Dark Portal QR & Social Banner: Scan once: order, rate, follow */}
        {cfg.showQrSocialBanner && (
          <section className="bill-dark-band rounded-2xl bg-gradient-to-r from-[#0B1424] via-[#101C32] to-[#0A1324] px-5 py-4 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-2.5">
              <div>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-white">
                  {cfg.scanBannerTitle}
                </h3>
                {cfg.scanBannerTelugu && (
                  <p className="text-[11px] font-semibold text-[#E5B842]">
                    {cfg.scanBannerTelugu}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
                <a
                  href={buildWhatsAppUrl(
                    cfg.whatsappNumber,
                    `Hi RAIS Agencies, contacting regarding Bill #${invoice.invoiceNumber}.`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-200 hover:text-white"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#22C55E] text-white">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <span>WhatsApp</span>
                </a>

                {cfg.googleReviewUrl ? (
                  <a
                    href={cfg.googleReviewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-200 hover:text-white"
                  >
                    <span className="bill-qr-card flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#EA4335] font-extrabold text-xs">
                      G
                    </span>
                    <span>Google</span>
                  </a>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-200">
                    <span className="bill-qr-card flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#EA4335] font-extrabold text-xs">
                      G
                    </span>
                    <span>Google</span>
                  </div>
                )}

                {cfg.instagramUrl ? (
                  <a
                    href={cfg.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-200 hover:text-white"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white">
                      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="5" />
                        <circle cx="12" cy="12" r="4" />
                        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                      </svg>
                    </span>
                    <span>Instagram</span>
                  </a>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-200">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white">
                      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="5" />
                        <circle cx="12" cy="12" r="4" />
                        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                      </svg>
                    </span>
                    <span>Instagram</span>
                  </div>
                )}

                {cfg.youtubeUrl ? (
                  <a
                    href={cfg.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-200 hover:text-white"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EF4444] text-white">
                      <Play className="h-4 w-4 fill-current" />
                    </span>
                    <span>YouTube</span>
                  </a>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-200">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EF4444] text-white">
                      <Play className="h-4 w-4 fill-current" />
                    </span>
                    <span>YouTube</span>
                  </div>
                )}

                {cfg.facebookUrl ? (
                  <a
                    href={cfg.facebookUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-200 hover:text-white"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2563EB] text-white font-extrabold text-sm">
                      f
                    </span>
                    <span>Facebook</span>
                  </a>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-200">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2563EB] text-white font-extrabold text-sm">
                      f
                    </span>
                    <span>Facebook</span>
                  </div>
                )}

                <Link
                  to="/catalog"
                  className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-200 hover:text-[#E5B842]"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0284C7] text-white">
                    <LayoutGrid className="h-4 w-4" />
                  </span>
                  <span>100+ Items</span>
                </Link>
              </div>

              <div className="text-[11px] font-semibold text-slate-300">
                {portalTarget.replace(/^https?:\/\//, "")}
              </div>
            </div>

            {/* White Scannable QR Card */}
            <div className="bill-qr-card self-start sm:self-center shrink-0 rounded-xl bg-white p-2 text-center shadow-lg">
              {portalQrDataUrl ? (
                <img
                  src={portalQrDataUrl}
                  alt="Scan once QR code for RAIS online store"
                  className="h-24 w-24 sm:h-28 sm:w-28"
                />
              ) : (
                <div className="h-24 w-24 sm:h-28 sm:w-28 animate-pulse rounded bg-slate-200" />
              )}
              <div className="font-mono-tech mt-1 text-[9.5px] font-extrabold uppercase tracking-wider text-[#0A1324]">
                SCAN ME
              </div>
            </div>
          </section>
        )}

        {/* 7. Personalized Thank-You & Physical Receiver Sign-Off Footer */}
        <footer className="space-y-3 pt-1 text-[11px]">
          <div className="rounded-xl border border-[#E5B842]/50 bg-[#FFFBEF] px-4 py-2 text-center font-extrabold text-[#9A7110]">
            {thankYouLine}
          </div>

          <div className="text-[10.5px] font-medium text-slate-600">
            {cfg.dispatchScheduleText}
          </div>

          {cfg.showReceiverSignoff && (
            <div className="grid gap-3 sm:grid-cols-12 items-end pt-2">
              <div className="sm:col-span-4 border-b border-slate-300 pb-1 text-slate-600">
                Delivered by:
              </div>
              <div className="sm:col-span-4 border-b border-slate-300 pb-1 text-slate-600">
                Received by:
              </div>
              <div className="sm:col-span-4 flex h-12 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[10px] font-semibold text-slate-500">
                Receiver Stamp / Sign
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 text-[10.5px] text-slate-500">
            <span>{cfg.damagePolicyText}</span>
            <strong className="text-[#0A1324]">{cfg.signatoryLabel}</strong>
          </div>
        </footer>
      </div>
    </article>
  );
}

export function buildBillWhatsAppShareUrl(invoice: OrderInvoiceData): string {
  const cfg = invoice.billConfig;
  const itemLines = invoice.items
    .map(
      (it, idx) =>
        `${idx + 1}. ${it.name} (${it.qty} × ${formatPaiseToInr(it.ratePaise)}) = ${formatPaiseToInr(it.lineTotalPaise)}`,
    )
    .join("\n");

  const lines = [
    `*${invoice.seller.name.toUpperCase()} — ${invoice.billType}*`,
    `Bill No: #${invoice.invoiceNumber}`,
    `Customer: ${invoice.buyer.businessName || invoice.buyer.name} (${invoice.buyer.customerCode})`,
    `Date: ${formatIstDateTime(invoice.issuedAt)}`,
    ``,
    itemLines,
    ``,
    `Bill Total: ${formatPaiseToInr(invoice.ledger.billTotalPaise)}`,
    cfg.showKhataPreviousDue
      ? `Previous Due: ${formatPaiseToInr(invoice.ledger.previousDuePaise)}`
      : null,
    `*Current Balance Due: ${formatPaiseToInr(invoice.ledger.currentBalanceDuePaise)}*`,
    `UPI Pay: ${invoice.seller.upiId} (${invoice.seller.upiPayeeName})`,
    `Store: ${cfg.scanTargetUrl}`,
  ]
    .filter((l) => l !== null)
    .join("\n");

  return buildWhatsAppUrl(invoice.buyer.phone || cfg.whatsappNumber, lines);
}
