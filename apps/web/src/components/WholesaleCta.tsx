import { ArrowRight, Building2, Check, Phone } from "lucide-react";
import { Link } from "react-router";

const SEGMENTS = [
  "Restaurants",
  "Cafes & Bakeries",
  "QSR Kitchens",
  "Retail Shops",
  "Distributors",
];

export function WholesaleCta() {
  return (
    <section
      id="wholesale-cta"
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#EAE9E4] bg-white shadow-xs"
    >
      <div className="grid lg:grid-cols-12">
        <div className="lg:col-span-7 p-6 sm:p-10 space-y-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C59824]">
            <Building2 className="h-4 w-4" aria-hidden="true" />
            Business Customer?
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#171717]">
            Unlock Special Wholesale Pricing.
          </h2>

          <p className="max-w-xl text-sm leading-relaxed text-[#737373]">
            Register your restaurant, cafe, cloud kitchen, bakery, or retail
            store to access carton rates, volume slab discounts, and priority
            depot dispatch across Rayachoty and India.
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {SEGMENTS.map((seg) => (
              <span
                key={seg}
                className="rounded-lg border border-[#EAE9E4] bg-[#F7F7F5] px-3 py-1 text-xs font-semibold text-[#171717]"
              >
                {seg}
              </span>
            ))}
          </div>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              to="/wholesale"
              className="inline-flex items-center gap-2 rounded-lg bg-[#070A11] px-5 py-3 text-xs sm:text-sm font-bold text-[#E5B842] hover:bg-slate-900 transition"
            >
              <span>Apply for Wholesale</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="tel:9347453135"
              className="inline-flex items-center gap-2 rounded-lg border border-[#E2E1DC] bg-white px-4 py-3 text-xs sm:text-sm font-semibold text-[#171717] hover:border-[#070A11] transition"
            >
              <Phone className="h-4 w-4 text-[#737373]" />
              <span>Call Desk: 9347453135</span>
            </a>
          </div>
        </div>

        <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[#EAE9E4] bg-[#FBF7EB]/85 p-6 sm:p-10 text-[#171717] flex flex-col justify-center space-y-4 dark:border-white/10 dark:bg-[#0D1322] dark:text-white">
          <div className="text-xs font-bold uppercase tracking-wider text-[#8C680D] dark:text-[#38BDF8]">
            B2B Account Privileges
          </div>
          <ul className="space-y-3 text-xs sm:text-sm text-[#3F3F46] dark:text-slate-200">
            <li className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#B48811] dark:text-[#E5B842]" />
              <span>Private server-verified wholesale &amp; carton rate slabs</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#B48811] dark:text-[#E5B842]" />
              <span>Minimum order quantity &amp; bulk box discounts</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#B48811] dark:text-[#E5B842]" />
              <span>Fast one-click repeat ordering from order history</span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
