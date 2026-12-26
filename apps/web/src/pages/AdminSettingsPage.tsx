import { useCallback, useEffect, useState } from "react";
import {
  Edit3,
  MapPin,
  Percent,
  Power,
  RefreshCw,
  Shield,
  Snowflake,
  Truck,
} from "lucide-react";
import {
  formatAuditAction,
  formatCustomerTier,
  formatIstDateTime,
  formatShippingZone,
  type AdminCouponRecord,
  type AdminDeliveryConfig,
} from "@rais/shared";
import { AdminBillStudioSection } from "../components/AdminBillStudioSection";
import { AdminLayout } from "../components/AdminLayout";
import { AdminStorefrontSettingsSection } from "../components/AdminStorefrontSettingsSection";
import { useAuth } from "../context/AuthContext";
import {
  fetchAdminAuditLogs,
  fetchAdminCoupons,
  fetchAdminDeliveryConfig,
  formatPaiseToInr,
  saveAdminCoupon,
  toggleAdminCoupon,
  updateAdminDeliverySettings,
  updateAdminShippingRule,
  upsertAdminPincode,
  type AuditLogEntry,
} from "../lib/api";

interface RuleDraft {
  baseChargeInr: string;
  perExtra500gInr: string;
  freeAboveInr: string;
  estimatedDaysMin: string;
  estimatedDaysMax: string;
  isActive: boolean;
}

export function AdminSettingsPage() {
  const { user, loadingAuth } = useAuth();
  const [coupons, setCoupons] = useState<AdminCouponRecord[]>([]);
  const [delivery, setDelivery] = useState<AdminDeliveryConfig | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Coupon create form
  const [code, setCode] = useState("");
  const [cpnDesc, setCpnDesc] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FLAT_PAISE">(
    "PERCENT",
  );
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderInr, setMinOrderInr] = useState("0");
  const [maxDiscountInr, setMaxDiscountInr] = useState("");
  const [eligibleTier, setEligibleTier] = useState<
    "ALL" | "RETAIL" | "WHOLESALE"
  >("ALL");
  const [usageLimit, setUsageLimit] = useState("");

  // Frozen settings draft
  const [frozenRadiusKm, setFrozenRadiusKm] = useState("50");
  const [frozenBaseInr, setFrozenBaseInr] = useState("40");
  const [frozenFreeInr, setFrozenFreeInr] = useState("");
  const [frozenEtaText, setFrozenEtaText] = useState("");
  const [frozenPaused, setFrozenPaused] = useState(false);

  // Shipping rules draft
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, RuleDraft>>({});

  // PIN add/update form
  const [pinCode, setPinCode] = useState("");
  const [pinCity, setPinCity] = useState("");
  const [pinDistrict, setPinDistrict] = useState("");
  const [pinState, setPinState] = useState("Andhra Pradesh");
  const [pinZone, setPinZone] = useState<
    "LOCAL_AP_TG" | "SOUTH_INDIA" | "REST_OF_INDIA"
  >("LOCAL_AP_TG");
  const [pinLat, setPinLat] = useState("");
  const [pinLng, setPinLng] = useState("");
  const [pinPkgOk, setPinPkgOk] = useState(true);
  const [pinCodOk, setPinCodOk] = useState(true);

  const loadData = useCallback(async () => {
    if (!user || user.role !== "ADMIN") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [cpnRes, delRes, logRes] = await Promise.all([
        fetchAdminCoupons(),
        fetchAdminDeliveryConfig(),
        fetchAdminAuditLogs(40),
      ]);
      setCoupons(cpnRes.coupons);
      setDelivery(delRes);
      setAuditLogs(logRes.logs);

      setFrozenRadiusKm(String(delRes.settings.frozenRadiusKm));
      setFrozenBaseInr(String(delRes.settings.frozenBaseChargePaise / 100));
      setFrozenFreeInr(
        delRes.settings.frozenFreeAbovePaise !== null
          ? String(delRes.settings.frozenFreeAbovePaise / 100)
          : "",
      );
      setFrozenEtaText(delRes.settings.frozenEtaText);
      setFrozenPaused(delRes.settings.frozenTemporarilyPaused);

      const drafts: Record<string, RuleDraft> = {};
      for (const r of delRes.shippingRules) {
        drafts[r.id] = {
          baseChargeInr: String(r.baseChargePaise / 100),
          perExtra500gInr: String(r.perExtra500gPaise / 100),
          freeAboveInr:
            r.freeAbovePaise !== null ? String(r.freeAbovePaise / 100) : "",
          estimatedDaysMin: String(r.estimatedDaysMin),
          estimatedDaysMax: String(r.estimatedDaysMax),
          isActive: r.isActive,
        };
      }
      setRuleDrafts(drafts);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load settings",
      });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!loadingAuth) {
      void loadData();
    }
  }, [loadingAuth, loadData]);

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey("coupon-save");
    setBanner(null);
    try {
      await saveAdminCoupon({
        code: code.trim().toUpperCase(),
        description: cpnDesc.trim(),
        discountType,
        discountValue: Number.parseInt(discountValue || "1", 10),
        minOrderInr: Number.parseFloat(minOrderInr || "0") || 0,
        maxDiscountInr: maxDiscountInr
          ? Number.parseFloat(maxDiscountInr)
          : null,
        eligibleTier,
        usageLimit: usageLimit ? Number.parseInt(usageLimit, 10) : null,
        isActive: true,
      });
      setBanner({
        type: "ok",
        text: `Saved coupon ${code.trim().toUpperCase()}.`,
      });
      setCode("");
      setCpnDesc("");
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save coupon",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleCoupon = async (id: string) => {
    setBusyKey(`cpn-${id}`);
    setBanner(null);
    try {
      const res = await toggleAdminCoupon(id);
      setBanner({
        type: "ok",
        text: `Coupon status switched to ${res.isActive ? "Active" : "Inactive"}.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to toggle coupon",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveFrozenSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey("frozen-settings");
    setBanner(null);
    try {
      await updateAdminDeliverySettings({
        frozenRadiusKm: Number.parseFloat(frozenRadiusKm || "50"),
        frozenBaseChargeInr: Number.parseFloat(frozenBaseInr || "0"),
        frozenFreeAboveInr: frozenFreeInr.trim()
          ? Number.parseFloat(frozenFreeInr)
          : null,
        frozenEtaText: frozenEtaText.trim(),
        frozenTemporarilyPaused: frozenPaused,
      });
      setBanner({
        type: "ok",
        text: "Updated 50 km Frozen delivery settings.",
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Failed to save delivery settings",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveRule = async (id: string) => {
    const rd = ruleDrafts[id];
    if (!rd) return;
    setBusyKey(`rule-${id}`);
    setBanner(null);
    try {
      await updateAdminShippingRule(id, {
        baseChargeInr: Number.parseFloat(rd.baseChargeInr || "0"),
        perExtra500gInr: Number.parseFloat(rd.perExtra500gInr || "0"),
        freeAboveInr: rd.freeAboveInr.trim()
          ? Number.parseFloat(rd.freeAboveInr)
          : null,
        estimatedDaysMin: Number.parseInt(rd.estimatedDaysMin || "1", 10),
        estimatedDaysMax: Number.parseInt(rd.estimatedDaysMax || "3", 10),
        isActive: rd.isActive,
      });
      setBanner({ type: "ok", text: "Updated shipping zone rule." });
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save rule",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSavePincode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey("pincode-save");
    setBanner(null);
    try {
      await upsertAdminPincode({
        pincode: pinCode.trim(),
        city: pinCity.trim(),
        district: pinDistrict.trim(),
        state: pinState.trim(),
        zoneCode: pinZone,
        latitude: Number.parseFloat(pinLat),
        longitude: Number.parseFloat(pinLng),
        packagingServiceable: pinPkgOk,
        codAvailable: pinCodOk,
      });
      setBanner({
        type: "ok",
        text: `Saved PIN ${pinCode.trim()} in serviceability directory.`,
      });
      setPinCode("");
      setPinCity("");
      setPinDistrict("");
      setPinLat("");
      setPinLng("");
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save PIN code",
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <AdminLayout
      title="Coupons, Delivery Rules & Audit Logs"
      subtitle="Coupons, 50 km zone, shipping & audit logs"
      actions={
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5B842] px-3.5 py-2 text-xs font-bold text-[#070A11]"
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

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-3xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Homepage Merchandising Controls (Best Sellers & Deal of the Day) */}
          <AdminStorefrontSettingsSection />

          {/* Bill Studio Customizer & Live Branded Preview */}
          <AdminBillStudioSection />

          {/* Coupons Manager */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Percent className="h-5 w-5 text-[#C59824]" />
              <div>
                <h2 className="text-base font-extrabold text-[#070A11]">
                  Coupons & Promotional Codes ({coupons.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Server-validated discounts during cart & checkout
                </p>
              </div>
            </div>

            <form
              onSubmit={handleSaveCoupon}
              className="grid gap-3 rounded-2xl bg-slate-50 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4"
            >
              <label className="font-semibold text-slate-700">
                Code *
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="RAIS50"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs uppercase"
                />
              </label>
              <label className="font-semibold text-slate-700">
                Type
                <select
                  value={discountType}
                  onChange={(e) =>
                    setDiscountType(
                      e.target.value as "PERCENT" | "FLAT_PAISE",
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="PERCENT">Percent (%)</option>
                  <option value="FLAT_PAISE">Flat Amount (₹)</option>
                </select>
              </label>
              <label className="font-semibold text-slate-700">
                {discountType === "PERCENT" ? "Discount % *" : "Discount ₹ *"}
                <input
                  type="number"
                  min="1"
                  required
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="font-semibold text-slate-700">
                Eligible Tier
                <select
                  value={eligibleTier}
                  onChange={(e) =>
                    setEligibleTier(
                      e.target.value as "ALL" | "RETAIL" | "WHOLESALE",
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="ALL">All Customers</option>
                  <option value="RETAIL">Retail Only</option>
                  <option value="WHOLESALE">Wholesale Only</option>
                </select>
              </label>
              <label className="font-semibold text-slate-700">
                Min Order (₹)
                <input
                  type="number"
                  min="0"
                  value={minOrderInr}
                  onChange={(e) => setMinOrderInr(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="font-semibold text-slate-700">
                Max Cap (₹, optional)
                <input
                  type="number"
                  min="0"
                  value={maxDiscountInr}
                  onChange={(e) => setMaxDiscountInr(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="font-semibold text-slate-700">
                Usage Limit (optional)
                <input
                  type="number"
                  min="1"
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="font-semibold text-slate-700">
                Description
                <input
                  value={cpnDesc}
                  onChange={(e) => setCpnDesc(e.target.value)}
                  placeholder="Promo description..."
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
              <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
                <button
                  type="submit"
                  disabled={busyKey === "coupon-save"}
                  className="rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] disabled:opacity-50"
                >
                  {busyKey === "coupon-save" ? "Saving..." : "Create / Update Coupon"}
                </button>
              </div>
            </form>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {coupons.map((cpn) => (
                <div
                  key={cpn.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <p className="font-mono text-sm font-extrabold text-[#070A11]">
                      {cpn.code}{" "}
                      <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 font-sans text-[10px] font-bold text-slate-700">
                        {cpn.eligibleTier === "ALL"
                          ? "All Customers"
                          : formatCustomerTier(cpn.eligibleTier)}
                      </span>
                    </p>
                    <p className="text-slate-600">
                      {cpn.discountType === "PERCENT"
                        ? `${cpn.discountValue}% off`
                        : `${formatPaiseToInr(cpn.discountValue)} flat`}{" "}
                      · Min {formatPaiseToInr(cpn.minOrderPaise)} · Used{" "}
                      {cpn.usedCount}
                      {cpn.usageLimit ? `/${cpn.usageLimit}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === `cpn-${cpn.id}`}
                    onClick={() => void handleToggleCoupon(cpn.id)}
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
                      cpn.isActive
                        ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                        : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    {cpn.isActive ? "Active" : "Paused"}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Frozen Delivery Settings + Pan-India Shipping Rules */}
          {delivery && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-3xl border border-sky-200 bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <Snowflake className="h-5 w-5 text-sky-600" />
                  <div>
                    <h2 className="text-base font-extrabold text-[#070A11]">
                      Rayachoty Frozen Zone Settings
                    </h2>
                    <p className="text-xs text-slate-500">
                      Origin: {delivery.settings.originName} (
                      {delivery.settings.originPincode}) ·{" "}
                      {delivery.settings.originLat},{" "}
                      {delivery.settings.originLng}
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleSaveFrozenSettings}
                  className="space-y-3 text-xs"
                >
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="font-semibold text-slate-700">
                      Max Radius (km)
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        required
                        value={frozenRadiusKm}
                        onChange={(e) => setFrozenRadiusKm(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="font-semibold text-slate-700">
                      Local Charge (₹)
                      <input
                        type="number"
                        min="0"
                        required
                        value={frozenBaseInr}
                        onChange={(e) => setFrozenBaseInr(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="font-semibold text-slate-700">
                      Free Above (₹)
                      <input
                        type="number"
                        min="0"
                        value={frozenFreeInr}
                        onChange={(e) => setFrozenFreeInr(e.target.value)}
                        placeholder="Optional"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                    </label>
                  </div>
                  <label className="block font-semibold text-slate-700">
                    Customer ETA Message
                    <input
                      required
                      value={frozenEtaText}
                      onChange={(e) => setFrozenEtaText(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 font-bold text-amber-900">
                    <input
                      type="checkbox"
                      checked={frozenPaused}
                      onChange={(e) => setFrozenPaused(e.target.checked)}
                    />
                    Temporarily pause ALL local frozen deliveries storefront-wide
                  </label>
                  <button
                    type="submit"
                    disabled={busyKey === "frozen-settings"}
                    className="rounded-xl bg-[#070A11] px-4 py-2 font-bold text-[#E5B842] disabled:opacity-50"
                  >
                    {busyKey === "frozen-settings"
                      ? "Saving..."
                      : "Save Frozen Zone Settings"}
                  </button>
                </form>
              </section>

              <section className="rounded-3xl border border-amber-200 bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <Truck className="h-5 w-5 text-amber-600" />
                  <div>
                    <h2 className="text-base font-extrabold text-[#070A11]">
                      Pan-India Packaging Shipping Rules
                    </h2>
                    <p className="text-xs text-slate-500">
                      Weight-slab rates evaluated dynamically per order zone
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {delivery.shippingRules.map((r) => {
                    const rd = ruleDrafts[r.id];
                    if (!rd) return null;
                    return (
                      <div
                        key={r.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between font-bold text-[#070A11]">
                          <span>
                            {r.name} ({formatShippingZone(r.zoneCode)})
                          </span>
                          <label className="inline-flex items-center gap-1 text-[11px]">
                            <input
                              type="checkbox"
                              checked={rd.isActive}
                              onChange={(e) =>
                                setRuleDrafts((prev) => ({
                                  ...prev,
                                  [r.id]: { ...rd, isActive: e.target.checked },
                                }))
                              }
                            />
                            Active
                          </label>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                          <label>
                            Base ₹
                            <input
                              type="number"
                              value={rd.baseChargeInr}
                              onChange={(e) =>
                                setRuleDrafts((prev) => ({
                                  ...prev,
                                  [r.id]: {
                                    ...rd,
                                    baseChargeInr: e.target.value,
                                  },
                                }))
                              }
                              className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1"
                            />
                          </label>
                          <label>
                            +500g ₹
                            <input
                              type="number"
                              value={rd.perExtra500gInr}
                              onChange={(e) =>
                                setRuleDrafts((prev) => ({
                                  ...prev,
                                  [r.id]: {
                                    ...rd,
                                    perExtra500gInr: e.target.value,
                                  },
                                }))
                              }
                              className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1"
                            />
                          </label>
                          <label>
                            Free ≥ ₹
                            <input
                              type="number"
                              value={rd.freeAboveInr}
                              onChange={(e) =>
                                setRuleDrafts((prev) => ({
                                  ...prev,
                                  [r.id]: { ...rd, freeAboveInr: e.target.value },
                                }))
                              }
                              placeholder="—"
                              className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1"
                            />
                          </label>
                          <label>
                            Min Days
                            <input
                              type="number"
                              value={rd.estimatedDaysMin}
                              onChange={(e) =>
                                setRuleDrafts((prev) => ({
                                  ...prev,
                                  [r.id]: {
                                    ...rd,
                                    estimatedDaysMin: e.target.value,
                                  },
                                }))
                              }
                              className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1"
                            />
                          </label>
                          <label>
                            Max Days
                            <input
                              type="number"
                              value={rd.estimatedDaysMax}
                              onChange={(e) =>
                                setRuleDrafts((prev) => ({
                                  ...prev,
                                  [r.id]: {
                                    ...rd,
                                    estimatedDaysMax: e.target.value,
                                  },
                                }))
                              }
                              className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1"
                            />
                          </label>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={busyKey === `rule-${r.id}`}
                            onClick={() => void handleSaveRule(r.id)}
                            className="rounded-lg bg-[#070A11] px-3 py-1 font-bold text-[#E5B842]"
                          >
                            {busyKey === `rule-${r.id}` ? "..." : "Save Rule"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* PIN Code Serviceability Directory */}
          {delivery && (
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <MapPin className="h-5 w-5 text-[#C59824]" />
                <div>
                  <h2 className="text-base font-extrabold text-[#070A11]">
                    PIN Code Serviceability Directory ({delivery.pincodes.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Manage destination PIN coordinates (used for Haversine 50 km distance), packaging courier zones & COD flags
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleSavePincode}
                className="grid gap-2.5 rounded-2xl bg-slate-50 p-4 text-xs sm:grid-cols-4"
              >
                <input
                  required
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="6-digit PIN *"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2"
                />
                <input
                  required
                  value={pinCity}
                  onChange={(e) => setPinCity(e.target.value)}
                  placeholder="City *"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2"
                />
                <input
                  required
                  value={pinDistrict}
                  onChange={(e) => setPinDistrict(e.target.value)}
                  placeholder="District *"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2"
                />
                <input
                  required
                  value={pinState}
                  onChange={(e) => setPinState(e.target.value)}
                  placeholder="State *"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2"
                />
                <select
                  value={pinZone}
                  onChange={(e) =>
                    setPinZone(
                      e.target.value as
                        | "LOCAL_AP_TG"
                        | "SOUTH_INDIA"
                        | "REST_OF_INDIA",
                    )
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="LOCAL_AP_TG">Local AP &amp; Telangana</option>
                  <option value="SOUTH_INDIA">South India</option>
                  <option value="REST_OF_INDIA">Rest of India</option>
                </select>
                <input
                  required
                  type="number"
                  step="any"
                  value={pinLat}
                  onChange={(e) => setPinLat(e.target.value)}
                  placeholder="Latitude *"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2"
                />
                <input
                  required
                  type="number"
                  step="any"
                  value={pinLng}
                  onChange={(e) => setPinLng(e.target.value)}
                  placeholder="Longitude *"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col gap-0.5 text-[11px]">
                    <label className="inline-flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={pinPkgOk}
                        onChange={(e) => setPinPkgOk(e.target.checked)}
                      />
                      Packaging OK
                    </label>
                    <label className="inline-flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={pinCodOk}
                        onChange={(e) => setPinCodOk(e.target.checked)}
                      />
                      COD OK
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={busyKey === "pincode-save"}
                    className="rounded-xl bg-[#070A11] px-3 py-2 font-bold text-[#E5B842]"
                  >
                    Save PIN
                  </button>
                </div>
              </form>

              <div className="max-h-64 overflow-y-auto overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2">PIN</th>
                      <th className="px-3 py-2">City / District</th>
                      <th className="px-3 py-2">Zone</th>
                      <th className="px-3 py-2">Coordinates</th>
                      <th className="px-3 py-2">Serviceability</th>
                      <th className="px-3 py-2 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {delivery.pincodes.map((pin) => (
                      <tr key={pin.pincode} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-bold text-[#070A11]">
                          {pin.pincode}
                        </td>
                        <td className="px-3 py-2">
                          {pin.city}, {pin.district} ({pin.state})
                        </td>
                        <td className="px-3 py-2 font-semibold">
                          {formatShippingZone(pin.zoneCode)}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                          {pin.latitude.toFixed(4)}, {pin.longitude.toFixed(4)}
                        </td>
                        <td className="px-3 py-2">
                          {pin.packagingServiceable ? "Packaging OK" : "Blocked"}{" "}
                          · {pin.codAvailable ? "COD OK" : "Prepaid"}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setPinCode(pin.pincode);
                              setPinCity(pin.city);
                              setPinDistrict(pin.district);
                              setPinState(pin.state);
                              setPinZone(pin.zoneCode);
                              setPinLat(String(pin.latitude));
                              setPinLng(String(pin.longitude));
                              setPinPkgOk(pin.packagingServiceable);
                              setPinCodOk(pin.codAvailable);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Full Audit Logs */}
          <section
            id="audit"
            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Shield className="h-5 w-5 text-[#070A11]" />
              <div>
                <h2 className="text-base font-extrabold text-[#070A11]">
                  Administrator Audit History
                </h2>
                <p className="text-xs text-slate-500">
                  Latest {auditLogs.length} immutable security & operations events
                </p>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs">
              {auditLogs.map((log) => {
                let prettyPayload = log.after_json;
                if (log.after_json) {
                  try {
                    prettyPayload = JSON.stringify(
                      JSON.parse(log.after_json),
                      null,
                      2,
                    );
                  } catch {
                    prettyPayload = log.after_json;
                  }
                }
                return (
                  <div key={log.id} className="py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#070A11]">
                        {formatAuditAction(log.action)}{" "}
                        <span className="font-normal text-slate-500">
                          ({log.entity_type}: {log.entity_id})
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {formatIstDateTime(log.created_at)}
                      </span>
                    </div>
                    {prettyPayload && (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-[11px] font-semibold text-slate-500 hover:text-[#070A11]">
                          View change details
                        </summary>
                        <pre className="mt-1.5 overflow-x-auto rounded-lg bg-slate-50 p-2.5 font-mono text-[11px] text-slate-700 border border-slate-200">
                          {prettyPayload}
                        </pre>
                      </details>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </AdminLayout>
  );
}
