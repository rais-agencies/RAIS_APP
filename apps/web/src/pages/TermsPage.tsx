import { Link } from "react-router";
import { FileText, Snowflake, Truck } from "lucide-react";

export function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="overflow-hidden rounded-3xl border border-[#EAE9E4] bg-white shadow-sm">
        <div className="bg-[#070A11] px-6 py-8 text-white sm:px-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#E5B842]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#E5B842]">
            <FileText className="h-3.5 w-3.5" />
            Commercial &amp; Retail Terms
          </div>
          <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">
            Terms of Service, Fulfilment &amp; Refunds
          </h1>
          <p className="mt-2 text-xs text-slate-300 sm:text-sm">
            RAIS Agencies · Rayachoty, Annamayya District, Andhra Pradesh
          </p>
        </div>

        <div className="space-y-7 p-6 text-sm leading-relaxed text-[#374151] sm:p-10">
          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#070A11]">
              1. Dual-Zone Fulfilment Rules
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#EAE9E4] bg-[#FBF7EB] p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#9A7110]">
                  <Truck className="h-4 w-4" />
                  Pan-India Packaging
                </div>
                <p className="text-xs text-[#171717]">
                  Pizza boxes, burger boxes, containers, paper cups, wraps, sauces, syrups,
                  and dry seasonings ship nationwide to serviceable Indian PIN codes based on
                  destination weight slabs.
                </p>
              </div>
              <div className="rounded-2xl border border-[#D8EFFA] bg-[#F0F9FF] p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0369A1]">
                  <Snowflake className="h-4 w-4" />
                  50 km Rayachoty Cold Chain
                </div>
                <p className="text-xs text-[#070A11]">
                  Frozen snacks, French fries, momos, dairy, ice creams, breads, and seafood
                  dispatches are strictly restricted within 50 km of RAIS Agencies,
                  Rayachoty (516269) via cold-chain delivery and are never shipped via
                  ambient courier.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#070A11]">
              2. Pricing, Slabs &amp; Wholesale Eligibility
            </h2>
            <p>
              All unit prices, volume pack slabs (such as 5+ packs), coupon discounts, and
              shipping fees are calculated and enforced on the RAIS backend server at checkout.
              Wholesale trade pricing becomes visible only after business verification and admin
              approval of a registered wholesale partner application.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#070A11]">
              3. Cancellations, Damaged Goods &amp; Perishables
            </h2>
            <p>
              Customers can request cancellation before dispatch from{" "}
              <Link to="/orders" className="font-bold text-[#070A11] underline decoration-[#E5B842]">
                My Orders
              </Link>{" "}
              or by calling <a href="tel:9347453135" className="font-bold underline">9347453135</a>.
              Due to cold-chain safety requirements, opened or thawed frozen items cannot be
              returned once delivered in frozen condition; verified transit shortages or damaged
              cartons reported upon delivery are credited or replaced immediately.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#070A11]">
              4. Contact Information
            </h2>
            <p>
              RAIS Agencies · Door No. 63/1, Beside Indel Money Bank, Sundupalli Road, Opp.
              Reddies Colony, Rayachoty – 516269 · Helpline:{" "}
              <a href="tel:9347453135" className="font-bold text-[#070A11] underline decoration-[#E5B842]">
                9347453135
              </a>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
