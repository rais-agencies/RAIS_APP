import { Link } from "react-router";
import { ShieldCheck, Lock, MapPin, Trash2, PhoneCall } from "lucide-react";

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="overflow-hidden rounded-3xl border border-[#EAE9E4] bg-white shadow-sm">
        <div className="bg-[#070A11] px-6 py-8 text-white sm:px-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#E5B842]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#E5B842]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Google Play Data Safety &amp; Privacy Disclosure
          </div>
          <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">
            Privacy Policy — RAIS Agencies
          </h1>
          <p className="mt-2 text-xs text-slate-300 sm:text-sm">
            Last updated: December 2026 · Applies to RAIS Online Store (Web, PWA &amp; Android App{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-[#E5B842]">
              com.raisagencies.store
            </code>
            )
          </p>
        </div>

        <div className="space-y-7 p-6 text-sm leading-relaxed text-[#374151] sm:p-10">
          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#070A11]">
              1. Data Controller &amp; Store Identity
            </h2>
            <p>
              RAIS Online Store is owned and operated by{" "}
              <strong className="text-[#070A11]">RAIS Agencies</strong>, located at
              Door No. 63/1, Beside Indel Money Bank, Sundupalli Road, Opp. Reddies
              Colony, Rayachoty – 516269, Annamayya District, Andhra Pradesh, India.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#070A11]">
              2. Information We Collect
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Account &amp; Identity:</strong> Full name, mobile phone number,
                optional email address, and securely salted/hashed password credentials.
              </li>
              <li>
                <strong>Delivery &amp; Serviceability Details:</strong> Saved street
                addresses, recipient contact details, and 6-digit Indian PIN codes used
                exclusively to check Pan-India packaging courier coverage and verify the
                50 km Rayachoty cold-chain radius for frozen products.
              </li>
              <li>
                <strong>Wholesale Verification (Optional B2B Applicants):</strong>{" "}
                Business name, outlet category, business address, and optional GSTIN for
                admin wholesale rate approval.
              </li>
              <li>
                <strong>Order, Cart &amp; Wishlist Records:</strong> Products ordered,
                quantities, pricing snapshots, fulfilment status, and optional user
                support/cancellation notes.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-[#EAE9E4] bg-[#F7F7F5] p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#070A11]">
              <Lock className="h-4 w-4 text-[#C59824]" />
              What We Do NOT Access or Store
            </div>
            <ul className="list-disc space-y-1 pl-5 text-xs sm:text-sm">
              <li>
                We do <strong>not</strong> access background GPS location, camera,
                microphone, contacts, SMS inbox, or external photo gallery storage.
              </li>
              <li>
                We never store debit/credit card numbers or UPI PINs on RAIS servers.
              </li>
              <li>We never sell or rent customer data to third-party advertisers.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#070A11]">
              3. How Information Is Used &amp; Shared
            </h2>
            <p>
              Data is used solely to authenticate accounts, validate delivery zones,
              fulfil retail or wholesale orders, prevent automated abuse, and comply with
              Indian tax/invoicing regulations. Data is transmitted exclusively over
              encrypted HTTPS connections and hosted on Cloudflare D1 / Workers. Delivery
              address and phone details are shared only with our local cold-chain fleet
              (within 50 km of Rayachoty) or designated courier partners for Pan-India
              packaging parcels.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#070A11]">
              4. Account &amp; Data Deletion Rights
            </h2>
            <p>
              Customers can request deletion of their RAIS account and associated personal
              profile data at any time inside the app under{" "}
              <Link to="/account" className="font-bold text-[#070A11] underline decoration-[#E5B842]">
                My Account
              </Link>{" "}
              or via our public web deletion portal at{" "}
              <Link
                to="/delete-account"
                className="font-bold text-[#070A11] underline decoration-[#E5B842]"
              >
                Account Deletion Request
              </Link>
              . Active sessions are revoked immediately upon submission, while statutory
              GST/order ledger entries may be retained as required by Indian law.
            </p>
          </section>

          <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#737373]">
                <MapPin className="h-3.5 w-3.5 text-[#C59824]" />
                Grievance &amp; Support Desk
              </div>
              <p className="text-sm font-bold text-[#070A11]">
                RAIS Agencies, Rayachoty – 516269 ·{" "}
                <a href="tel:9347453135" className="underline decoration-[#E5B842]">
                  9347453135
                </a>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/delete-account"
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Account
              </Link>
              <a
                href="tel:9347453135"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#070A11] px-3.5 py-2 text-xs font-bold text-[#E5B842]"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                Call Support
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
