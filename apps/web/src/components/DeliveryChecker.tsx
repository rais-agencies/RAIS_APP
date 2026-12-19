import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  MapPin,
  Package,
  Snowflake,
  XCircle,
} from "lucide-react";
import type { DeliveryCheckResult, PincodeQuickOption } from "@rais/shared";
import { formatPaiseToInr } from "../lib/api";

interface DeliveryCheckerProps {
  result: DeliveryCheckResult | null;
  quickPincodes: PincodeQuickOption[];
  isChecking: boolean;
  error: string | null;
  onCheckPincode: (pincode: string) => Promise<void>;
}

export function DeliveryChecker({
  result,
  quickPincodes,
  isChecking,
  error,
  onCheckPincode,
}: DeliveryCheckerProps) {
  const [inputPin, setInputPin] = useState(result?.pincode ?? "516269");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onCheckPincode(inputPin);
  };

  const handleQuickSelect = async (pin: string) => {
    setInputPin(pin);
    await onCheckPincode(pin);
  };

  return (
    <section
      id="delivery-checker"
      className="scroll-mt-32 rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm"
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left column: Input & Quick Verification */}
        <div className="lg:col-span-5 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#070A11] px-3 py-1 text-xs font-semibold text-[#E5B842]">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            Live Delivery Eligibility Engine
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#070A11]">
            Check your delivery PIN code
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Packaging products ship across India via courier. Frozen food products
            require cold-chain dispatch within a{" "}
            <strong className="text-[#070A11]">50 km straight-line radius</strong> of
            RAIS Agencies, Rayachoty (516269).
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <label htmlFor="pincode-input" className="sr-only">
              6-digit Indian PIN code
            </label>
            <div className="relative flex-1">
              <MapPin
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="pincode-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={inputPin}
                onChange={(e) =>
                  setInputPin(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
                }
                placeholder="Enter 6-digit PIN (e.g. 516269)"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pl-10 pr-4 text-sm font-semibold tracking-wider text-[#070A11] focus:border-[#070A11] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E5B842]/40"
              />
            </div>
            <button
              type="submit"
              disabled={isChecking || inputPin.length !== 6}
              className="rounded-xl bg-[#070A11] px-5 py-3 text-sm font-semibold text-[#E5B842] hover:bg-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {isChecking ? "Checking..." : "Check PIN"}
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {quickPincodes.length > 0 && (
            <div className="pt-1">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Sample verified PINs (from D1 database)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickPincodes.slice(0, 8).map((opt) => {
                  const isSelected = result?.pincode === opt.pincode;
                  return (
                    <button
                      key={opt.pincode}
                      type="button"
                      onClick={() => handleQuickSelect(opt.pincode)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                        isSelected
                          ? "border-[#070A11] bg-[#070A11] text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      <span>{opt.city}</span>
                      <span className="opacity-70">{opt.pincode}</span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          opt.frozenEligible ? "bg-[#38BDF8]" : "bg-[#E5B842]"
                        }`}
                        title={
                          opt.frozenEligible
                            ? "Within 50 km frozen radius"
                            : "Packaging courier only"
                        }
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right column: Dual Fulfilment Status Cards */}
        <div className="lg:col-span-7 space-y-4">
          {result ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 px-4 py-3 border border-slate-200/80">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Checked Destination
                  </span>
                  <div className="text-base font-bold text-[#070A11]">
                    {result.location
                      ? `${result.location.city}, ${result.location.district}, ${result.location.state} — ${result.pincode}`
                      : `PIN ${result.pincode} (Not in verified directory)`}
                  </div>
                </div>
                {result.distanceKm !== null && (
                  <div className="rounded-xl bg-white px-3 py-1.5 text-right border border-slate-200">
                    <div className="text-[11px] font-medium text-slate-500">
                      Distance from Rayachoty
                    </div>
                    <div className="text-sm font-bold text-[#070A11]">
                      {result.distanceKm.toFixed(2)} km{" "}
                      <span className="text-xs font-normal text-slate-500">
                        / {result.origin.frozenRadiusKm} km limit
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {/* Packaging Card */}
                <div
                  className={`rounded-2xl border p-4 ${
                    result.packaging.serviceable
                      ? "border-emerald-200 bg-emerald-50/40"
                      : "border-amber-200 bg-amber-50/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#070A11]">
                      <Package className="h-4 w-4 text-[#C59824]" aria-hidden="true" />
                      Packaging Products
                    </div>
                    {result.packaging.serviceable ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="h-5 w-5 text-amber-600 shrink-0" />
                    )}
                  </div>
                  <div className="mt-2 text-sm font-semibold text-[#070A11]">
                    {result.packaging.serviceable
                      ? "Pan-India Courier Serviceable"
                      : "Unverified / Unavailable PIN"}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {result.packaging.message}
                  </p>
                  {result.packaging.serviceable && (
                    <dl className="mt-3 space-y-1 border-t border-emerald-200/70 pt-2.5 text-xs text-slate-700">
                      <div className="flex justify-between">
                        <dt>Estimated dispatch:</dt>
                        <dd className="font-semibold">
                          {result.packaging.estimatedDeliveryText}
                        </dd>
                      </div>
                      {result.packaging.baseChargePaise !== null && (
                        <div className="flex justify-between">
                          <dt>Base shipping slab:</dt>
                          <dd className="font-semibold">
                            {formatPaiseToInr(result.packaging.baseChargePaise)}
                          </dd>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <dt>Cash on delivery:</dt>
                        <dd className="font-semibold">
                          {result.packaging.codAvailable ? "Configurable" : "Prepaid only"}
                        </dd>
                      </div>
                    </dl>
                  )}
                </div>

                {/* Frozen Card */}
                <div
                  className={`rounded-2xl border p-4 ${
                    result.frozen.eligible
                      ? "border-sky-200 bg-sky-50/50"
                      : "border-rose-200 bg-rose-50/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#070A11]">
                      <Snowflake className="h-4 w-4 text-[#0284C7]" aria-hidden="true" />
                      Frozen Foods (50 km)
                    </div>
                    {result.frozen.eligible ? (
                      <CheckCircle2 className="h-5 w-5 text-[#0284C7] shrink-0" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-600 shrink-0" />
                    )}
                  </div>
                  <div className="mt-2 text-sm font-semibold text-[#070A11]">
                    {result.frozen.eligible
                      ? "Local Cold-Chain Eligible"
                      : result.frozen.status === "TEMPORARILY_PAUSED"
                        ? "Temporarily Paused by Admin"
                        : "Outside 50 km Frozen Zone"}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {result.frozen.message}
                  </p>
                  {result.frozen.eligible && (
                    <dl className="mt-3 space-y-1 border-t border-sky-200/80 pt-2.5 text-xs text-slate-700">
                      {result.frozen.chargePaise !== null && (
                        <div className="flex justify-between">
                          <dt>Local delivery fee:</dt>
                          <dd className="font-semibold">
                            {formatPaiseToInr(result.frozen.chargePaise)}
                          </dd>
                        </div>
                      )}
                      {result.frozen.freeAbovePaise !== null && (
                        <div className="flex justify-between">
                          <dt>Free delivery above:</dt>
                          <dd className="font-semibold">
                            {formatPaiseToInr(result.frozen.freeAbovePaise)}
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}
                </div>
              </div>

              {/* Mixed Cart Rule Callout */}
              <div className="rounded-2xl bg-[#070A11] px-4 py-3 text-xs text-slate-200">
                <strong className="text-[#E5B842]">Mixed-Cart Fulfilment Rule: </strong>
                {result.frozen.eligible && result.packaging.serviceable
                  ? "Both Packaging (nationwide courier) and Frozen (Rayachoty local cold-chain) are available here. Mixed orders automatically split into two tracked fulfilment groups."
                  : result.packaging.serviceable
                    ? "At this PIN code, customers can check out Packaging products via nationwide courier, while Frozen items are strictly blocked from courier shipping."
                    : "Enter a verified destination PIN or coordinates before checkout to validate Packaging and Frozen fulfilment groups."}
              </div>
            </>
          ) : (
            <div className="flex h-full min-h-[220px] items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
              Enter a 6-digit Indian PIN code to inspect real-time Packaging &amp; Frozen
              delivery eligibility from Cloudflare D1.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
