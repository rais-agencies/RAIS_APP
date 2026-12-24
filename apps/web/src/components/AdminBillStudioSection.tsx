import { useEffect, useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, FileText, Save } from "lucide-react";
import {
  DEFAULT_BILL_SETTINGS,
  formatInrPaiseInWords,
  RAIS_BUSINESS_INFO,
  type BillSettingsConfig,
  type OrderInvoiceData,
} from "@rais/shared";
import { fetchAdminBillSettings, saveAdminBillSettings } from "../lib/api";
import { BrandedBillSheet } from "./BrandedBillSheet";

export function AdminBillStudioSection() {
  const [cfg, setCfg] = useState<BillSettingsConfig>({
    ...DEFAULT_BILL_SETTINGS,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminBillSettings()
      .then((res) => {
        if (active) setCfg(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const updated = await saveAdminBillSettings(cfg);
      setCfg(updated);
      setStatusMsg({
        type: "ok",
        text: "Branded bill template settings saved to Cloudflare D1.",
      });
    } catch (err) {
      setStatusMsg({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Could not save bill settings",
      });
    } finally {
      setSaving(false);
    }
  };

  const samplePreviousDue = cfg.showKhataPreviousDue ? 1072600 : 0;
  const sampleBillTotal = 34500;
  const sampleDue = sampleBillTotal + samplePreviousDue;

  const previewInvoice: OrderInvoiceData = {
    invoiceNumber: "INV-202612-00263",
    orderNumber: "202612-00263",
    issuedAt: new Date().toISOString(),
    billType: "WHOLESALE BILL",
    billStatusStamp: "ISSUED",
    seller: {
      name: RAIS_BUSINESS_INFO.brandName,
      subtitle: cfg.headerSubtitle,
      address: RAIS_BUSINESS_INFO.addressLine,
      phone: RAIS_BUSINESS_INFO.phone,
      secondaryPhone: cfg.secondaryPhone,
      email: cfg.contactEmail,
      websiteUrl: cfg.websiteUrl,
      gstNumber: cfg.gstNumber,
      upiId: cfg.upiId,
      upiPayeeName: cfg.upiPayeeName,
      state: RAIS_BUSINESS_INFO.state,
    },
    buyer: {
      name: "QUBA (Sample Outlet)",
      businessName: "QUBA (Sample Outlet)",
      customerCode: "CUST-0049",
      phone: "9701133116",
      addressLine: "Near Bus Stand, Rayachoty, Andhra Pradesh",
      pincode: "516269",
      state: "Andhra Pradesh",
      customerTier: "WHOLESALE",
      termsText: cfg.defaultTermsText,
      payByDate: new Date().toISOString(),
    },
    isInterState: false,
    items: [
      {
        sku: "SAUCE-5KG",
        name: "Tomato Sauce 5kg",
        hsnCode: "21032000",
        qty: 1,
        packSize: "5 kg CAN",
        unit: "CAN",
        ratePaise: 34500,
        gstRateBps: 1200,
        taxablePaise: 30804,
        cgstPaise: 1848,
        sgstPaise: 1848,
        igstPaise: 0,
        lineTotalPaise: 34500,
      },
    ],
    totals: {
      subtotalPaise: 34500,
      discountPaise: 0,
      shippingPaise: 0,
      taxableTotalPaise: 30804,
      cgstTotalPaise: 1848,
      sgstTotalPaise: 1848,
      igstTotalPaise: 0,
      includedTaxTotalPaise: 3696,
      grandTotalPaise: 34500,
    },
    ledger: {
      billTotalPaise: sampleBillTotal,
      previousDuePaise: samplePreviousDue,
      currentBalanceDuePaise: sampleDue,
      totalDueInWords: formatInrPaiseInWords(sampleDue),
    },
    crossSellItems: [
      {
        id: "sample-1",
        slug: "catalog",
        name: 'Pizza Box 8"x8" Printed Laminated',
        packSize: "100 Nos",
        imageUrl: "/assets/placeholders/packaging-spec-view.svg",
        inStock: true,
        retailPricePaise: 62000,
        whatsappText: "Hi RAIS Agencies, please quote Pizza Box 8x8.",
      },
      {
        id: "sample-2",
        slug: "catalog",
        name: "Milky Mist Cheese Slice 765g",
        packSize: "765g Packet",
        imageUrl: "/assets/placeholders/frozen-coldchain-view.svg",
        inStock: true,
        retailPricePaise: 39000,
        whatsappText: "Hi RAIS Agencies, please quote Milky Mist Cheese Slice.",
      },
      {
        id: "sample-3",
        slug: "catalog",
        name: "Hup Hup French Fries 6mm",
        packSize: "2.5 kg Packet",
        imageUrl: "/assets/placeholders/frozen-coldchain-view.svg",
        inStock: true,
        retailPricePaise: 28000,
        whatsappText: "Hi RAIS Agencies, please quote Hup Hup French Fries 6mm.",
      },
    ],
    billConfig: cfg,
    paymentMethod: "COD",
    paymentStatus: "PENDING",
  };

  return (
    <section
      id="bill-studio"
      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-[#C59824]" />
          <div>
            <h2 className="text-base font-extrabold text-[#070A11]">
              Bill Studio · Customizable Branded Wholesale &amp; Retail Bills
            </h2>
            <p className="text-xs text-slate-500">
              Customize UPI ID, Khata Previous Due block, bilingual WhatsApp cross-sells, portal QR target, and dispatch footer
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowLivePreview((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#070A11] bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#070A11] hover:bg-slate-100 cursor-pointer"
        >
          {showLivePreview ? (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              Hide Bill Preview
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              Live Preview Bill
            </>
          )}
        </button>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
            statusMsg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
      ) : (
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {/* Quick Module Toggles */}
          <div className="grid gap-2.5 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                key: "showKhataPreviousDue" as const,
                label: "Show Khata Previous Due & Balance",
              },
              {
                key: "showCrossSell" as const,
                label: "Show Bilingual 'Shops also order' Strip",
              },
              {
                key: "showUpiBox" as const,
                label: "Show Official UPI Settlement Box + Pay QR",
              },
              {
                key: "showQrSocialBanner" as const,
                label: "Show Dark 'Scan Once' QR + Social Banner",
              },
              {
                key: "showReceiverSignoff" as const,
                label: "Show Delivered / Received Sign-Off Strip",
              },
              {
                key: "showGstColumns" as const,
                label: "Show HSN & CGST/SGST Columns Default",
              },
            ].map((tog) => (
              <label
                key={tog.key}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-800 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={cfg[tog.key]}
                  onChange={(e) =>
                    setCfg((prev) => ({ ...prev, [tog.key]: e.target.checked }))
                  }
                />
                <span>{tog.label}</span>
              </label>
            ))}
          </div>

          {/* Fields Grid */}
          <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="font-semibold text-slate-700">
              Header Subtitle
              <input
                required
                value={cfg.headerSubtitle}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, headerSubtitle: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              Secondary Order Desk Phone
              <input
                value={cfg.secondaryPhone}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, secondaryPhone: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              Contact Email
              <input
                value={cfg.contactEmail}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, contactEmail: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              Website Label / Store URL
              <input
                value={cfg.websiteUrl}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, websiteUrl: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              RAIS GSTIN (Optional)
              <input
                value={cfg.gstNumber}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, gstNumber: e.target.value.toUpperCase() }))
                }
                placeholder="37AAAAA0000A1Z5"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              Official UPI ID *
              <input
                required
                value={cfg.upiId}
                onChange={(e) => setCfg((p) => ({ ...p, upiId: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              UPI Payee Name *
              <input
                required
                value={cfg.upiPayeeName}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, upiPayeeName: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              Default Payment Terms
              <input
                required
                value={cfg.defaultTermsText}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, defaultTermsText: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              WhatsApp Business Number *
              <input
                required
                value={cfg.whatsappNumber}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, whatsappNumber: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700 sm:col-span-2">
              Cross-Sell Section Title (English + Telugu)
              <input
                required
                value={cfg.crossSellTitle}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, crossSellTitle: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              QR Target Link *
              <input
                required
                value={cfg.scanTargetUrl}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, scanTargetUrl: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              QR Banner Headline
              <input
                required
                value={cfg.scanBannerTitle}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, scanBannerTitle: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              QR Banner Telugu Line
              <input
                value={cfg.scanBannerTelugu}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, scanBannerTelugu: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              Thank-You Strip (&#123;customer&#125; supported)
              <input
                required
                value={cfg.thankYouTemplate}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, thankYouTemplate: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700 sm:col-span-2">
              Depot &amp; Cold-Chain Dispatch Schedule Line
              <input
                required
                value={cfg.dispatchScheduleText}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, dispatchScheduleText: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              Signatory Label
              <input
                required
                value={cfg.signatoryLabel}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, signatoryLabel: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700 sm:col-span-3">
              Damage / Return Policy Footer
              <input
                required
                value={cfg.damagePolicyText}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, damagePolicyText: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              Google Review URL
              <input
                value={cfg.googleReviewUrl}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, googleReviewUrl: e.target.value }))
                }
                placeholder="https://g.page/r/..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              Instagram URL
              <input
                value={cfg.instagramUrl}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, instagramUrl: e.target.value }))
                }
                placeholder="https://instagram.com/..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="font-semibold text-slate-700">
              YouTube / Facebook URL
              <input
                value={cfg.youtubeUrl}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, youtubeUrl: e.target.value }))
                }
                placeholder="https://youtube.com/@..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#070A11] px-5 py-2.5 text-xs font-extrabold text-[#E5B842] hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving Template..." : "Save Bill Studio Template"}
            </button>
          </div>
        </form>
      )}

      {showLivePreview && (
        <div className="border-t border-slate-200 pt-5 space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Interactive Live Preview (Sample Wholesale Bill #INV-202612-00263)
          </div>
          <BrandedBillSheet invoice={previewInvoice} configOverride={cfg} />
        </div>
      )}
    </section>
  );
}
