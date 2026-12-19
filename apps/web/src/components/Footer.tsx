import { MapPin, Phone, ShieldCheck } from "lucide-react";
import { RAIS_BUSINESS_INFO } from "@rais/shared";
import type { HealthResponse } from "../lib/api";
import { RaisLogo } from "./RaisLogo";

interface FooterProps {
  health: HealthResponse | null;
}

export function Footer({ health }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-slate-800 bg-[#070A11] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <RaisLogo tone="light" />
            <p className="text-sm leading-relaxed text-slate-400">
              Independent online storefront for RAIS Agencies — supplying food-service
              packaging across India and cold-chain frozen foods within a 50 km radius
              of Rayachoty.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  health?.ok && health.database.connected
                    ? "bg-emerald-400"
                    : "bg-amber-400"
                }`}
              />
              <span>
                {health?.ok && health.database.connected
                  ? `Worker API & D1 Connected (${health.database.tableCount ?? 0} schema tables)`
                  : "Connecting to local API..."}
              </span>
            </div>
          </div>

          <div className="md:col-span-4 space-y-3 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#E5B842]">
              Store &amp; Dispatch Origin
            </h3>
            <div className="flex items-start gap-2.5 text-slate-300">
              <MapPin className="h-4 w-4 shrink-0 text-[#E5B842] mt-1" aria-hidden="true" />
              <address className="not-italic leading-relaxed">
                <strong className="text-white">{RAIS_BUSINESS_INFO.brandName}</strong>
                <br />
                {RAIS_BUSINESS_INFO.addressLine}
                <br />
                {RAIS_BUSINESS_INFO.district}, {RAIS_BUSINESS_INFO.state}
              </address>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-[#38BDF8]" aria-hidden="true" />
              <a
                href="tel:9347453135"
                className="font-semibold text-white hover:text-[#E5B842] transition"
              >
                {RAIS_BUSINESS_INFO.phone}
              </a>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#E5B842]">
              Platform &amp; Fulfilment Guarantees
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li className="flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                <span>Server-validated Retail &amp; B2B pricing, inventory &amp; split dispatch</span>
              </li>
              <li>Installable Android &amp; Mobile Web PWA with offline fallback</li>
              <li>Zero-card infrastructure: React + Vite + Cloudflare Workers &amp; D1</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800/90 pt-6 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} RAIS Agencies, Rayachoty. All rights reserved.</p>
          <p>Sample preview listings are clearly marked until genuine RAIS inventory is added.</p>
        </div>
      </div>
    </footer>
  );
}
