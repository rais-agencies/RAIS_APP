import { Link } from "react-router";
import { MapPin, Phone, ShieldCheck, Snowflake, Truck } from "lucide-react";
import type { HealthResponse } from "../lib/api";
import { RaisLogo } from "./RaisLogo";

export function Footer({ health }: { health?: HealthResponse | null }) {
  return (
    <footer className="cv-auto mt-8 sm:mt-12 border-t border-[#DFDBD0] bg-[#ECE9E0] text-[#3F3F46] dark:border-slate-800 dark:bg-[#070A11] dark:text-slate-300 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-8 print:hidden">
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-12">
        {/* Compact Mobile Web Strip — keeps focus on shopping feed */}
        <div className="space-y-3 md:hidden">
          <div className="flex items-center justify-between gap-2">
            <RaisLogo />
            <a
              href="tel:9347453135"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/80 dark:bg-white/10 px-3 py-1.5 text-xs font-bold text-[#070A11] dark:text-white"
            >
              <Phone className="h-3.5 w-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
              <span>9347453135</span>
            </a>
          </div>
          <p className="text-[11px] leading-relaxed text-[#52525B] dark:text-slate-400">
            Beside Indel Money Bank, Sundupalli Road, Opp. Reddies Colony, Rayachoty – 516269
          </p>
        </div>

        <div className="hidden md:grid gap-8 sm:gap-10 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-4 space-y-4">
            <RaisLogo />
            <p className="max-w-sm text-xs leading-relaxed text-[#52525B] dark:text-slate-400">
              Direct commercial supply from Rayachoty for food-service packaging across
              India and temperature-controlled frozen essentials within 50 km.
            </p>
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5B842]/50 bg-[#FFFDF6] px-3 py-1 text-[#8F6B13] dark:border-[#E5B842]/30 dark:bg-[#E5B842]/10 dark:text-[#E5B842]">
                <Truck className="h-3.5 w-3.5" />
                Pan-India Packaging
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/45 bg-[#F0F9FF] px-3 py-1 text-[#0284C7] dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/10 dark:text-[#38BDF8]">
                <Snowflake className="h-3.5 w-3.5" />
                50 km Rayachoty Frozen
              </span>
            </div>
          </div>

          {/* Shop Links */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#070A11] dark:text-white">
              Shop Storefront
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link
                  to="/catalog?fulfilment=NATIONAL_PACKAGING"
                  className="hover:text-[#E5B842] transition-colors"
                >
                  Packaging Products
                </Link>
              </li>
              <li>
                <Link
                  to="/catalog?fulfilment=LOCAL_FROZEN"
                  className="hover:text-[#38BDF8] transition-colors"
                >
                  Frozen Foods (50 km)
                </Link>
              </li>
              <li>
                <Link
                  to="/categories/french-fries"
                  className="hover:text-[#E5B842] transition-colors"
                >
                  French Fries
                </Link>
              </li>
              <li>
                <Link
                  to="/catalog?tag=offers"
                  className="hover:text-[#E5B842] transition-colors"
                >
                  Bulk &amp; Pack Deals
                </Link>
              </li>
              <li>
                <Link
                  to="/catalog?tag=best_seller"
                  className="hover:text-[#E5B842] transition-colors"
                >
                  Best Sellers
                </Link>
              </li>
            </ul>
          </div>

          {/* Account & Policies */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#070A11] dark:text-white">
              Account &amp; Policies
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/account" className="hover:text-[#070A11] dark:hover:text-white transition-colors">
                  My Account &amp; Saved Addresses
                </Link>
              </li>
              <li>
                <Link to="/orders" className="hover:text-[#070A11] dark:hover:text-white transition-colors">
                  Orders &amp; Quick Reorder
                </Link>
              </li>
              <li>
                <Link to="/wholesale" className="hover:text-[#B98916] dark:hover:text-[#E5B842] transition-colors">
                  Wholesale B2B Registration
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#B98916] dark:hover:text-[#E5B842] transition-colors">
                  Privacy Policy &amp; Data Safety
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#B98916] dark:hover:text-[#E5B842] transition-colors">
                  Terms, Cold-Chain &amp; Refunds
                </Link>
              </li>
              <li>
                <Link
                  to="/delete-account"
                  className="text-[#52525B] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 transition-colors"
                >
                  Request Account Deletion
                </Link>
              </li>
            </ul>
          </div>

          {/* Rayachoty Depot Info */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#070A11] dark:text-white">
              RAIS Depot &amp; Desk
            </h3>
            <div className="space-y-2.5 text-xs leading-relaxed text-[#52525B] dark:text-slate-400">
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-[#C59824] dark:text-[#E5B842] mt-0.5" />
                <span>
                  Door No. 63/1, Beside Indel Money Bank, Sundupalli Road, Opp.
                  Reddies Colony, Rayachoty – 516269, Annamayya District, AP
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
                <a
                  href="tel:9347453135"
                  className="font-bold text-[#070A11] dark:text-white hover:text-[#B98916] dark:hover:text-[#E5B842]"
                >
                  +91 9347453135
                </a>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {health?.database.connected
                    ? `Live DB connected · Secure HTTPS checkout`
                    : "Server-verified pricing & secure HTTPS checkout"}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-[#DCD8CB] dark:border-slate-800/80 pt-5 text-[11px] text-[#52525B] dark:text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} RAIS Agencies, Rayachoty. All rights reserved.</p>
          <p>
            Official Retail &amp; B2B Store · <Link to="/privacy" className="underline hover:text-[#070A11] dark:hover:text-slate-300">Privacy</Link> · <Link to="/terms" className="underline hover:text-[#070A11] dark:hover:text-slate-300">Terms</Link> · <Link to="/delete-account" className="underline hover:text-[#070A11] dark:hover:text-slate-300">Account Deletion</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
