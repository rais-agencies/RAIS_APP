import { Building2, Check, Lock, Phone } from "lucide-react";

const WHOLESALE_SEGMENTS = [
  "Restaurants",
  "Cafes",
  "QSR Kitchens",
  "Retail Shops",
  "Distributors",
];

export function WholesaleCta() {
  return (
    <section
      id="wholesale-cta"
      className="scroll-mt-32 overflow-hidden rounded-3xl bg-[#070A11] text-white shadow-lg ring-1 ring-white/10"
    >
      <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#E5B842]/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#E5B842] ring-1 ring-[#E5B842]/30">
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            Trade &amp; Bulk Partner Program
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Wholesale pricing for commercial kitchens &amp; retail partners
          </h2>

          <p className="text-sm sm:text-base leading-relaxed text-slate-300">
            Unlock carton rates, minimum-order slabs, and bulk packaging or cold-chain
            supply after quick business verification by RAIS Agencies. Wholesale pricing
            remains private on the backend until admin approval.
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {WHOLESALE_SEGMENTS.map((segment) => (
              <span
                key={segment}
                className="rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 text-xs font-medium text-slate-200"
              >
                {segment}
              </span>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
              <Lock className="h-4 w-4" aria-hidden="true" />
              Role-Gated Server Pricing
            </div>
            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <Check className="h-4 w-4 shrink-0 text-[#E5B842] mt-0.5" />
                <span>Business name, type, address, PIN code &amp; optional GST verification</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="h-4 w-4 shrink-0 text-[#E5B842] mt-0.5" />
                <span>Separate retail and wholesale price tiers stored in D1</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="h-4 w-4 shrink-0 text-[#E5B842] mt-0.5" />
                <span>Self-service registration &amp; admin approval portal launching in Stage 3</span>
              </li>
            </ul>

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <a
                href="tel:9347453135"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5B842] px-4 py-2.5 text-sm font-bold text-[#070A11] hover:bg-[#f0c75a] transition"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                Enquire: 9347453135
              </a>
              <span className="inline-flex items-center justify-center rounded-xl border border-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-300">
                Online Form · Stage 3
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
