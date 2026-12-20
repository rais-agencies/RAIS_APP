import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import {
  ArrowRight,
  FolderOpen,
  Search,
  Snowflake,
  Tag,
  Truck,
  X,
} from "lucide-react";
import type { SearchSuggestionsResponse } from "@rais/shared";
import { fetchSearchSuggestions } from "../lib/api";

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

const POPULAR_CATEGORIES = [
  { label: "Pizza & Food Packaging", to: "/categories/food-packaging-disposables" },
  { label: "Chicken & Non-Veg Snacks", to: "/categories/chicken-non-veg-snacks" },
  { label: "Veg Snacks & Fries", to: "/categories/veg-snacks-fries" },
  { label: "Dairy & Mozzarella Cheese", to: "/categories/dairy-essentials-sweet-corn" },
  { label: "Sauces & Mayonnaise", to: "/categories/gourmet-sauces-mayonnaise" },
  { label: "Syrups & Fruit Crushes", to: "/categories/mojito-syrups-fruit-crushes" },
];

const POPULAR_BRANDS = [
  { name: "TRIKEN", slug: "triken" },
  { name: "McCain", slug: "mccain" },
  { name: "Del Monte", slug: "del-monte" },
  { name: "Milky Mist", slug: "milky-mist" },
  { name: "Amul", slug: "amul" },
  { name: "ITC Master Chef", slug: "itc-master-chef" },
  { name: "Manama", slug: "manama" },
];

export function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchSuggestionsResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const handleBackOverlay = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", handleEsc);
    window.addEventListener("rais:close-overlay", handleBackOverlay);
    return () => {
      window.removeEventListener("keydown", handleEsc);
      window.removeEventListener("rais:close-overlay", handleBackOverlay);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetchSearchSuggestions(trimmed, controller.signal);
        setResults(res);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setResults(null);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  if (!open) return null;

  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    go(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/catalog");
  };

  const hasMatches =
    Boolean(results) &&
    (results!.categories.length > 0 ||
      results!.brands.length > 0 ||
      results!.products.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#070A11]/55 p-3 pt-[calc(1rem+env(safe-area-inset-top))] sm:p-6 sm:pt-16 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Search RAIS storefront"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#E6E5E1] bg-white shadow-2xl">
        {/* Search Input Row */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-1.5 border-b border-[#EAE9E4] px-3 py-2.5 sm:gap-2 sm:px-4 sm:py-3"
        >
          <Search className="h-5 w-5 shrink-0 text-[#737373]" />
          <input
            ref={inputRef}
            type="text"
            inputMode="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products & brands..."
            className="min-w-0 flex-1 bg-transparent py-1.5 text-sm sm:text-base text-[#171717] placeholder:text-[#737373] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xs font-semibold text-[#737373] hover:bg-[#F7F7F5] hover:text-[#171717]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="submit"
            className="min-h-[40px] shrink-0 rounded-lg bg-[#070A11] px-3.5 py-2 text-xs font-bold text-[#E5B842]"
          >
            Search
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search overlay"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#737373] hover:bg-[#F7F7F5] hover:text-[#171717]"
          >
            <X className="h-5 w-5" />
          </button>
        </form>

        {/* Body */}
        <div className="max-h-[70vh] overflow-y-auto p-5 space-y-6">
          {query.trim().length < 2 ? (
            <>
              <div className="space-y-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#737373]">
                  Popular Categories
                </h3>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_CATEGORIES.map((cat) => (
                    <button
                      key={cat.to}
                      type="button"
                      onClick={() => go(cat.to)}
                      className="rounded-lg border border-[#E6E5E1] bg-[#F7F7F5] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:border-[#070A11] transition"
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#737373]">
                  Popular Brands
                </h3>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_BRANDS.map((brand) => (
                    <button
                      key={brand.slug}
                      type="button"
                      onClick={() =>
                        go(`/catalog?brand=${encodeURIComponent(brand.slug)}`)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#171717] hover:border-[#E5B842] transition"
                    >
                      <Tag className="h-3 w-3 text-[#C59824]" />
                      {brand.name}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : loading ? (
            <p className="py-6 text-center text-xs text-[#737373]">
              Searching RAIS product catalog...
            </p>
          ) : !hasMatches ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm font-semibold text-[#171717]">
                No matches for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="text-xs text-[#737373]">
                Try searching &ldquo;pizza&rdquo;, &ldquo;fries&rdquo;,
                &ldquo;momos&rdquo;, &ldquo;mozzarella&rdquo;, or browse by
                department below.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => go("/catalog?fulfilment=NATIONAL_PACKAGING")}
                  className="rounded-lg bg-[#070A11] px-3.5 py-2 text-xs font-bold text-[#E5B842]"
                >
                  Browse Packaging
                </button>
                <button
                  type="button"
                  onClick={() => go("/catalog?fulfilment=LOCAL_FROZEN")}
                  className="rounded-lg border border-[#E2E1DC] px-3.5 py-2 text-xs font-semibold text-[#171717]"
                >
                  Browse Frozen Foods
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {results!.categories.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#737373]">
                    Categories
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {results!.categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => go(`/categories/${cat.slug}`)}
                        className="flex items-center justify-between rounded-lg border border-[#EAE9E4] px-3 py-2 text-left text-xs hover:bg-[#F7F7F5]"
                      >
                        <span className="inline-flex items-center gap-2 font-semibold text-[#171717]">
                          <FolderOpen className="h-3.5 w-3.5 text-[#C59824]" />
                          {cat.name}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#737373]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results!.brands.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#737373]">
                    Brands
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {results!.brands.map((brand) => (
                      <button
                        key={brand.id}
                        type="button"
                        onClick={() =>
                          go(`/catalog?brand=${encodeURIComponent(brand.slug)}`)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAE9E4] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#F7F7F5]"
                      >
                        <Tag className="h-3.5 w-3.5 text-[#0284C7]" />
                        {brand.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results!.products.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#737373]">
                    Matching Products
                  </div>
                  <div className="divide-y divide-[#F0EFEA] rounded-xl border border-[#EAE9E4]">
                    {results!.products.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => go(`/products/${prod.slug}`)}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#F7F7F5]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[#171717]">
                            {prod.name}
                          </div>
                          <div className="text-[11px] text-[#737373]">
                            {prod.categoryName} · {prod.packSize}
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            prod.fulfilmentType === "LOCAL_FROZEN"
                              ? "bg-sky-50 text-[#0284C7]"
                              : "bg-amber-50 text-[#9A7414]"
                          }`}
                        >
                          {prod.fulfilmentType === "LOCAL_FROZEN" ? (
                            <Snowflake className="h-2.5 w-2.5" />
                          ) : (
                            <Truck className="h-2.5 w-2.5" />
                          )}
                          {prod.fulfilmentType === "LOCAL_FROZEN"
                            ? "Frozen"
                            : "Packaging"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  go(`/search?q=${encodeURIComponent(query.trim())}`)
                }
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#070A11] py-2.5 text-xs font-bold text-[#E5B842]"
              >
                View all search results for &ldquo;{query.trim()}&rdquo;
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
