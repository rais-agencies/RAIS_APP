import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Snowflake,
  Truck,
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

  useEffect(() => {
    if (result?.pincode) {
      setInputPin(result.pincode);
    }
  }, [result?.pincode]);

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
      className="scroll-mt-24 rounded-2xl border border-[#EAE9E4] bg-white p-5 sm:p-8 shadow-xs"
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5 space-y-3.5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#C59824]">
            Delivery Availability
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#171717]">
            Check your PIN code eligibility
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#737373]">
            Packaging delivers nationwide across India. Frozen foods require
            cold-chain dispatch within 50 km of Rayachoty (516269).
          </p>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]" />
              <input
                id="pincode-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={inputPin}
                onChange={(e) =>
                  setInputPin(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
                }
                placeholder="Enter 6-digit PIN"
                className="w-full rounded-lg border border-[#E2E1DC] bg-[#F7F7F5] py-2.5 pl-9 pr-3 text-sm font-semibold tracking-wider text-[#171717] focus:border-[#070A11] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isChecking || inputPin.length !== 6}
              className="rounded-lg bg-[#070A11] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#E5B842] disabled:opacity-50 cursor-pointer"
            >
              {isChecking ? "..." : "Check"}
            </button>
          </form>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {quickPincodes.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {quickPincodes.slice(0, 6).map((opt) => (
                <button
                  key={opt.pincode}
                  type="button"
                  onClick={() => void handleQuickSelect(opt.pincode)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    result?.pincode === opt.pincode
                      ? "border-[#070A11] bg-[#070A11] text-[#E5B842]"
                      : "border-[#EAE9E4] bg-[#F7F7F5] text-[#171717] hover:border-[#070A11]"
                  }`}
                >
                  <span>{opt.city}</span>
                  <span className="opacity-70">{opt.pincode}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-3">
          {result ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAE9E4] bg-[#F7F7F5] px-4 py-2.5">
                <div className="text-xs sm:text-sm font-bold text-[#171717]">
                  {result.location
                    ? `${result.location.city}, ${result.location.state} — ${result.pincode}`
                    : `PIN ${result.pincode}`}
                </div>
                {result.distanceKm !== null && (
                  <div className="text-xs font-semibold text-[#737373]">
                    {result.distanceKm.toFixed(1)} km from Rayachoty
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#EAE9E4] bg-white p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#171717]">
                      <Truck className="h-4 w-4 text-[#C59824]" />
                      Packaging (Pan-India)
                    </span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <p className="text-xs text-[#737373]">
                    {result.packaging.message}
                  </p>
                  {result.packaging.serviceable &&
                    result.packaging.baseChargePaise !== null && (
                      <p className="text-[11px] font-semibold text-[#171717]">
                        Base courier:{" "}
                        {formatPaiseToInr(result.packaging.baseChargePaise)} ·{" "}
                        {result.packaging.estimatedDeliveryText}
                      </p>
                    )}
                </div>

                <div
                  className={`rounded-xl border p-4 space-y-1.5 ${
                    result.frozen.eligible
                      ? "border-sky-200 bg-[#F0F9FF]"
                      : "border-rose-200 bg-rose-50/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#171717]">
                      <Snowflake className="h-4 w-4 text-[#0284C7]" />
                      Frozen Foods (50 km)
                    </span>
                    {result.frozen.eligible ? (
                      <CheckCircle2 className="h-4 w-4 text-[#0284C7]" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-600" />
                    )}
                  </div>
                  <p className="text-xs text-[#737373]">
                    {result.frozen.message}
                  </p>
                  {result.frozen.eligible && result.frozen.chargePaise !== null && (
                    <p className="text-[11px] font-semibold text-[#171717]">
                      Local fee: {formatPaiseToInr(result.frozen.chargePaise)} ·{" "}
                      {result.frozen.estimatedDeliveryText}
                    </p>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-[#D4D3CE] p-6 text-center text-xs text-[#737373]">
              Enter a 6-digit PIN code to verify nationwide packaging and local
              50 km frozen food eligibility.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
