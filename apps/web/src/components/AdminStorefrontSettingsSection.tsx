import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Award, Flame, Save, Sparkles } from "lucide-react";
import {
  DEFAULT_STOREFRONT_SETTINGS,
  type StorefrontSettingsConfig,
} from "@rais/shared";
import {
  fetchAdminStorefrontSettings,
  saveAdminStorefrontSettings,
} from "../lib/api";

export function AdminStorefrontSettingsSection() {
  const [cfg, setCfg] = useState<StorefrontSettingsConfig>({
    ...DEFAULT_STOREFRONT_SETTINGS,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminStorefrontSettings()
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
      const updated = await saveAdminStorefrontSettings(cfg);
      setCfg(updated);
      setStatusMsg({
        type: "ok",
        text: "Homepage Best Sellers & Deal of the Day visibility saved to live storefront.",
      });
    } catch (err) {
      setStatusMsg({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Could not save homepage section settings",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      id="storefront-sections"
      className="rounded-3xl border border-[#E5B842]/45 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#070A11] text-[#E5B842]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#070A11]">
              Homepage Sections — Best Sellers &amp; Deal of the Day
            </h2>
            <p className="text-xs text-slate-500">
              Show or hide customer homepage sections and customize headlines
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <Link
            to="/admin/products?tag=deal_of_day"
            className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-amber-900 hover:bg-amber-100"
          >
            <Flame className="h-3.5 w-3.5" />
            Manage Deal SKUs →
          </Link>
          <Link
            to="/admin/products?tag=best_seller"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[#070A11] hover:bg-slate-100"
          >
            <Award className="h-3.5 w-3.5" />
            Manage Best Sellers →
          </Link>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
            statusMsg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {loading ? (
        <div className="h-36 animate-pulse rounded-2xl bg-slate-100" />
      ) : (
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Section Option 1: Deal of the Day */}
            <div className="rounded-2xl border border-slate-200 bg-[#FBF9F2] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#070A11]">
                  <Flame className="h-4 w-4 text-[#C59824]" />
                  Deal of the Day Section
                </span>
                <label className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-1.5 font-bold text-[#070A11] cursor-pointer">
                  <input
                    type="checkbox"
                    aria-label="Show Deal of the Day section on Homepage"
                    checked={cfg.showDealOfTheDay}
                    onChange={(e) =>
                      setCfg((prev) => ({
                        ...prev,
                        showDealOfTheDay: e.target.checked,
                      }))
                    }
                  />
                  <span>{cfg.showDealOfTheDay ? "Shown on Home" : "Hidden"}</span>
                </label>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <label className="font-semibold text-slate-700">
                  Section Title *
                  <input
                    required
                    value={cfg.dealOfDayTitle}
                    onChange={(e) =>
                      setCfg((prev) => ({
                        ...prev,
                        dealOfDayTitle: e.target.value,
                      }))
                    }
                    placeholder="Deal of the Day"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#070A11]"
                  />
                </label>
                <label className="font-semibold text-slate-700">
                  Badge Label *
                  <input
                    required
                    value={cfg.dealOfDayBadge}
                    onChange={(e) =>
                      setCfg((prev) => ({
                        ...prev,
                        dealOfDayBadge: e.target.value,
                      }))
                    }
                    placeholder="DEAL OF THE DAY"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold uppercase text-[#070A11]"
                  />
                </label>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <label className="font-semibold text-slate-700">
                  Subtitle
                  <input
                    value={cfg.dealOfDaySubtitle}
                    onChange={(e) =>
                      setCfg((prev) => ({
                        ...prev,
                        dealOfDaySubtitle: e.target.value,
                      }))
                    }
                    placeholder="Special trade & kitchen pack offers"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#070A11]"
                  />
                </label>
                <label className="font-semibold text-slate-700">
                  Optional Validity Note
                  <input
                    value={cfg.dealOfDayValidUntil ?? ""}
                    onChange={(e) =>
                      setCfg((prev) => ({
                        ...prev,
                        dealOfDayValidUntil: e.target.value || null,
                      }))
                    }
                    placeholder="e.g. Today until 9 PM IST"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#070A11]"
                  />
                </label>
              </div>
            </div>

            {/* Section Option 2: Best Sellers */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#070A11]">
                  <Award className="h-4 w-4 text-[#0284C7]" />
                  Best Sellers Section
                </span>
                <label className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-1.5 font-bold text-[#070A11] cursor-pointer">
                  <input
                    type="checkbox"
                    aria-label="Show Best Sellers section on Homepage"
                    checked={cfg.showBestSellers}
                    onChange={(e) =>
                      setCfg((prev) => ({
                        ...prev,
                        showBestSellers: e.target.checked,
                      }))
                    }
                  />
                  <span>{cfg.showBestSellers ? "Shown on Home" : "Hidden"}</span>
                </label>
              </div>

              <label className="block font-semibold text-slate-700">
                Section Title *
                <input
                  required
                  value={cfg.bestSellersTitle}
                  onChange={(e) =>
                    setCfg((prev) => ({
                      ...prev,
                      bestSellersTitle: e.target.value,
                    }))
                  }
                  placeholder="Best Sellers"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#070A11]"
                />
              </label>

              <p className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-[11px] leading-relaxed text-slate-600">
                Shows stocked SKUs marked <strong className="text-[#070A11]">Best Seller</strong>, automatically sorting the customer&apos;s active mode (Frozen Foods or Packaging) first. Mark or edit individual SKUs under{" "}
                <Link to="/admin/products" className="font-bold text-[#0284C7] underline">
                  Products &amp; CSV
                </Link>.
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving Sections..." : "Save Homepage Section Settings"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
