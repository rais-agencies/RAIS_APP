import { Link } from "react-router";
import { MapPin, Phone, ShieldCheck } from "lucide-react";
import { RAIS_BUSINESS_INFO } from "@rais/shared";
import { isNativeApp, type HealthResponse } from "../lib/api";
import { RaisLogo } from "./RaisLogo";

interface FooterProps {
  health: HealthResponse | null;
}

export function Footer({ health }: FooterProps) {
  return (
    <footer className="border-t border-slate-800 bg-[#070A11] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-4 space-y-4">
            <RaisLogo tone="light" />
            <p className="text-sm leading-relaxed text-slate-400">
              Your dependable partner for nationwide food-service packaging and
              50 km cold-chain frozen food essentials dispatched from our
              Rayachoty depot.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  health?.ok && health.database.connected
                    ? "bg-emerald-400"
                    : "bg-[#E5B842]"
                }`}
              />
              <span>
                {health?.ok && health.database.connected
                  ? "Live Store & Delivery Engine Ready"
                  : "Rayachoty Dispatch & Order Desk Open"}
              </span>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#E5B842]">
              Shop Departments
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>
                <Link
                  to="/catalog?fulfilment=NATIONAL_PACKAGING"
                  className="hover:text-white transition"
                >
                  Packaging &amp; Supplies (Pan-India)
                </Link>
              </li>
              <li>
                <Link
                  to="/catalog?fulfilment=LOCAL_FROZEN"
                  className="hover:text-white transition"
                >
                  Frozen Foods (50 km Rayachoty)
                </Link>
              </li>
              <li>
                <Link to="/catalog?tag=best_seller" className="hover:text-white transition">
                  Best Sellers &amp; Top Picks
                </Link>
              </li>
              <li>
                <Link to="/wholesale" className="hover:text-white transition">
                  Business Wholesale Program
                </Link>
              </li>
              <li>
                <Link to="/orders" className="hover:text-white transition">
                  Track Orders &amp; Reorder
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#E5B842]">
              Rayachoty Depot &amp; Desk
            </h3>
            <div className="flex items-start gap-2.5 text-xs text-slate-300">
              <MapPin
                className="mt-0.5 h-4 w-4 shrink-0 text-[#E5B842]"
                aria-hidden="true"
              />
              <address className="not-italic leading-relaxed">
                <strong className="text-white">
                  {RAIS_BUSINESS_INFO.brandName}
                </strong>
                <br />
                {RAIS_BUSINESS_INFO.addressLine}
                <br />
                {RAIS_BUSINESS_INFO.district}, {RAIS_BUSINESS_INFO.state}
              </address>
            </div>
            <div className="flex items-center gap-2.5 text-xs">
              <Phone className="h-4 w-4 shrink-0 text-[#38BDF8]" />
              <a
                href="tel:9347453135"
                className="font-semibold text-white hover:text-[#E5B842]"
              >
                +91 {RAIS_BUSINESS_INFO.phone}
              </a>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#E5B842]">
              Fulfilment
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>Server-verified pricing &amp; stock</span>
              </li>
              <li>Split mixed-cart shipping</li>
              {!isNativeApp() && <li>Installable mobile PWA</li>}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800/90 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            © {new Date().getFullYear()} RAIS Agencies, Rayachoty. All rights
            reserved.
          </p>
          <p>Retail &amp; Business Wholesale Food Commerce</p>
        </div>
      </div>
    </footer>
  );
}
