import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import {
  ArrowRight,
  FolderOpen,
  MapPin,
  Menu,
  Package,
  Phone,
  Search,
  Snowflake,
  Tag,
  X,
} from "lucide-react";
import type { SearchSuggestionsResponse } from "@rais/shared";
import { useDelivery } from "../context/DeliveryContext";
import { fetchSearchSuggestions } from "../lib/api";
import { RaisLogo } from "./RaisLogo";

export function Header() {
  const navigate = useNavigate();
  const { activeDelivery, setPinModalOpen } = useDelivery();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [suggestions, setSuggestions] =
    useState<SearchSuggestionsResponse | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (trimmed.length < 2) {
      setSuggestions(null);
      setLoadingSuggestions(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoadingSuggestions(true);
      try {
        const res = await fetchSearchSuggestions(trimmed, controller.signal);
        setSuggestions(res);
      } catch {
        // Ignore aborted or transient suggestion failures
      } finally {
        setLoadingSuggestions(false);
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [searchTerm]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = desktopSearchRef.current?.contains(target);
      const inMobile = mobileSearchRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setShowDropdown(false);
    setMobileMenuOpen(false);
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  const navigateAndClose = (to: string) => {
    setShowDropdown(false);
    setMobileMenuOpen(false);
    navigate(to);
  };

  const hasSuggestionResults =
    suggestions !== null &&
    (suggestions.categories.length > 0 ||
      suggestions.brands.length > 0 ||
      suggestions.products.length > 0);

  const renderSuggestionsDropdown = () => {
    if (!showDropdown || searchTerm.trim().length < 2) return null;

    return (
      <div
        role="listbox"
        aria-label="Search suggestions"
        className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
      >
        {loadingSuggestions ? (
          <div className="px-4 py-3 text-xs text-slate-500">
            Searching RAIS catalogue...
          </div>
        ) : !hasSuggestionResults ? (
          <div className="p-4 text-xs text-slate-600">
            No direct matches for &ldquo;{searchTerm.trim()}&rdquo;.{" "}
            <button
              type="button"
              onClick={() =>
                navigateAndClose(
                  `/search?q=${encodeURIComponent(searchTerm.trim())}`,
                )
              }
              className="font-semibold text-[#070A11] underline cursor-pointer"
            >
              Open full search
            </button>
          </div>
        ) : (
          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {suggestions.categories.length > 0 && (
              <div className="p-2.5">
                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Categories
                </div>
                {suggestions.categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigateAndClose(`/categories/${cat.slug}`)}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-[#070A11]">
                      <FolderOpen className="h-3.5 w-3.5 text-[#C59824]" />
                      {cat.name}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {cat.fulfilmentType === "LOCAL_FROZEN"
                        ? "Frozen · 50 km"
                        : "Pan-India"}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {suggestions.brands.length > 0 && (
              <div className="p-2.5">
                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Brands
                </div>
                {suggestions.brands.map((brand) => (
                  <button
                    key={brand.id}
                    type="button"
                    onClick={() =>
                      navigateAndClose(
                        `/catalog?brand=${encodeURIComponent(brand.slug)}`,
                      )
                    }
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-[#070A11]">
                      <Tag className="h-3.5 w-3.5 text-[#0284C7]" />
                      {brand.name}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                ))}
              </div>
            )}

            {suggestions.products.length > 0 && (
              <div className="p-2.5">
                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Products
                </div>
                {suggestions.products.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => navigateAndClose(`/products/${prod.slug}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#070A11]">
                        {prod.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">
                        {prod.categoryName} · {prod.packSize}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        prod.fulfilmentType === "LOCAL_FROZEN"
                          ? "bg-sky-50 text-sky-800"
                          : "bg-amber-50 text-amber-900"
                      }`}
                    >
                      {prod.fulfilmentType === "LOCAL_FROZEN"
                        ? "Frozen"
                        : "Packaging"}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                navigateAndClose(
                  `/search?q=${encodeURIComponent(searchTerm.trim())}`,
                )
              }
              className="flex w-full items-center justify-center gap-1.5 bg-slate-50 px-4 py-2.5 text-xs font-bold text-[#070A11] hover:bg-slate-100 cursor-pointer"
            >
              View all results for &ldquo;{searchTerm.trim()}&rdquo;
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const navLinks = [
    { label: "Home", to: "/", end: true },
    { label: "All Catalogue", to: "/catalog", end: true },
    {
      label: "Packaging (Pan-India)",
      to: "/catalog?fulfilment=NATIONAL_PACKAGING",
      end: false,
    },
    {
      label: "Frozen (50 km)",
      to: "/catalog?fulfilment=LOCAL_FROZEN",
      end: false,
    },
    { label: "Search", to: "/search", end: true },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      {/* Top utility bar */}
      <div className="bg-[#070A11] text-white text-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-[#E5B842] font-medium">
              <Package className="h-3.5 w-3.5" aria-hidden="true" />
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
          <Link to="/" className="min-w-0 shrink focus:outline-none">
            <RaisLogo />
          </Link>

          {/* Desktop search bar with live suggestions */}
          <div
            ref={desktopSearchRef}
            className="relative hidden md:block flex-1 max-w-lg mx-4"
          >
            <form onSubmit={handleSearchSubmit}>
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
                  value={searchTerm}
                  onFocus={() => setShowDropdown(true)}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setShowDropdown(true);
                  }}
                  placeholder="Search pizza boxes, paper cups, fries, momos..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-[#070A11] placeholder:text-slate-400 focus:border-[#070A11] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E5B842]/40 transition"
                />
              </div>
            </form>
            {renderSuggestionsDropdown()}
          </div>

          {/* Right actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setPinModalOpen(true)}
              className="inline-flex max-w-[138px] sm:max-w-none items-center gap-1.5 sm:gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 sm:px-3 sm:py-2 text-left text-xs hover:border-[#E5B842] hover:bg-amber-50/40 transition cursor-pointer"
            >
              <MapPin
                className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#C59824]"
                aria-hidden="true"
              />
              <div className="min-w-0 leading-tight">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 truncate">
                  {activeDelivery
                    ? `PIN ${activeDelivery.pincode}`
                    : "Delivery Zone"}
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
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile search bar */}
        <div ref={mobileSearchRef} className="relative mt-2.5 md:hidden">
          <form onSubmit={handleSearchSubmit}>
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
                value={searchTerm}
                onFocus={() => setShowDropdown(true)}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setShowDropdown(true);
                }}
                placeholder="Search packaging or frozen foods..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-[#070A11] placeholder:text-slate-400 focus:border-[#070A11] focus:bg-white focus:outline-none"
              />
            </div>
          </form>
          {renderSuggestionsDropdown()}
        </div>

        {/* Desktop navigation links */}
        <nav
          aria-label="Primary navigation"
          className="mt-2.5 hidden lg:flex items-center justify-between border-t border-slate-100 pt-2.5 text-sm"
        >
          <div className="flex items-center gap-6">
            {navLinks.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `font-medium transition underline-offset-4 ${
                    isActive
                      ? "text-[#070A11] underline decoration-[#E5B842] decoration-2 font-semibold"
                      : "text-slate-700 hover:text-[#070A11] hover:underline decoration-[#E5B842] decoration-2"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            <span>
              Stage 2 Storefront: Catalogue, Search &amp; Product Details · Accounts &amp; Cart in Stages 3–4
            </span>
          </div>
        </nav>

        {/* Mobile drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="mt-3 flex flex-col gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-3 lg:hidden"
          >
            {navLinks.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#070A11] hover:bg-white"
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setPinModalOpen(true);
              }}
              className="rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#C59824] hover:bg-white"
            >
              Change Delivery PIN Code
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
