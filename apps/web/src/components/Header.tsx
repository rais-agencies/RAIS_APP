import { useState } from "react";
import { MapPin, Menu, Phone, Search, Snowflake, Truck, X } from "lucide-react";
import type { DeliveryCheckResult } from "@rais/shared";
import { RaisLogo } from "./RaisLogo";

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  activeDelivery: DeliveryCheckResult | null;
  onScrollToSection: (id: string) => void;
}

export function Header({
  searchQuery,
  onSearchChange,
  activeDelivery,
  onScrollToSection,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: "Packaging (Pan-India)", id: "packaging-section" },
    { label: "Frozen (50 km)", id: "frozen-section" },
    { label: "PIN Checker", id: "delivery-checker" },
    { label: "Wholesale B2B", id: "wholesale-cta" },
  ];

  const handleNavClick = (id: string) => {
    setMobileMenuOpen(false);
    onScrollToSection(id);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      {/* Top utility announcement bar */}
      <div className="bg-[#070A11] text-white text-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-[#E5B842] font-medium">
              <Truck className="h-3.5 w-3.5" aria-hidden="true" />
              Packaging shipped across India
            </span>
            <span className="hidden sm:inline text-slate-600">|</span>
            <span className="inline-flex items-center gap-1.5 text-[#38BDF8] font-medium">
              <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
              Frozen food within 50 km of Rayachoty
            </span>
          </div>
          <a
            href="tel:9347453135"
            className="inline-flex items-center gap-1.5 font-semibold text-slate-200 hover:text-[#E5B842] transition-colors"
          >
            <Phone className="h-3.5 w-3.5 text-[#E5B842]" aria-hidden="true" />
            <span>Support: 9347453135</span>
          </a>
        </div>
      </div>

      {/* Main header bar */}
      <div className="mx-auto max-w-7xl px-3.5 py-2.5 sm:px-6 sm:py-3">
        <div className="flex items-center justify-between gap-2 sm:gap-3 min-w-0">
          <a href="#top" className="min-w-0 shrink focus:outline-none">
            <RaisLogo />
          </a>

          {/* Desktop search bar */}
          <div className="hidden md:flex flex-1 max-w-lg mx-4">
            <label htmlFor="desktop-catalog-search" className="sr-only">
              Search packaging or frozen foods
            </label>
            <div className="relative w-full">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="desktop-catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search pizza boxes, paper cups, fries, momos..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-[#070A11] placeholder:text-slate-400 focus:border-[#070A11] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E5B842]/40 transition"
              />
            </div>
          </div>

          {/* Right actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => handleNavClick("delivery-checker")}
              className="inline-flex max-w-[138px] sm:max-w-none items-center gap-1.5 sm:gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 sm:px-3 sm:py-2 text-left text-xs hover:border-[#E5B842] hover:bg-amber-50/40 transition cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#C59824]" aria-hidden="true" />
              <div className="min-w-0 leading-tight">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 truncate">
                  {activeDelivery ? `PIN ${activeDelivery.pincode}` : "Delivery Zone"}
                </div>
                <div className="font-semibold text-[#070A11] truncate">
                  {activeDelivery?.location
                    ? `${activeDelivery.location.city}${activeDelivery.frozen.eligible ? " · All" : " · Pkg"}`
                    : "Check PIN"}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex lg:hidden shrink-0 items-center justify-center rounded-xl border border-slate-200 p-2 text-[#070A11] hover:bg-slate-50"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile search bar */}
        <div className="mt-3 md:hidden">
          <label htmlFor="mobile-catalog-search" className="sr-only">
            Search packaging or frozen foods
          </label>
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="mobile-catalog-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search packaging or frozen foods..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-[#070A11] placeholder:text-slate-400 focus:border-[#070A11] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Desktop navigation links */}
        <nav
          aria-label="Primary sections"
          className="mt-2.5 hidden lg:flex items-center justify-between border-t border-slate-100 pt-2.5 text-sm"
        >
          <div className="flex items-center gap-6">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className="font-medium text-slate-700 hover:text-[#070A11] hover:underline decoration-[#E5B842] decoration-2 underline-offset-4 transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            <span>Stage 1 Storefront Foundation · Accounts &amp; Checkout in Stages 3–4</span>
          </div>
        </nav>

        {/* Mobile drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="mt-3 flex flex-col gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-3 lg:hidden"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className="rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#070A11] hover:bg-white"
              >
                {item.label}
              </button>
            ))}
            <div className="mt-1 border-t border-slate-200 pt-2 px-3 text-xs text-slate-500">
              Stage 1 Foundation: Live PIN checker &amp; catalogue preview
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
