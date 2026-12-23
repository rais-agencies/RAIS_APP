import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router";
import {
  ArrowRight,
  Camera,
  Clock,
  FolderOpen,
  Mic,
  MicOff,
  Search,
  Snowflake,
  Sparkles,
  Tag,
  Truck,
  X,
} from "lucide-react";
import type { CatalogPreviewItem, SearchSuggestionsResponse } from "@rais/shared";
import { useThemeLanguage } from "../context/ThemeLanguageContext";
import {
  fetchSearchSuggestions,
  formatPaiseToInr,
  runVisualProductSearch,
} from "../lib/api";

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

const POPULAR_CATEGORIES = [
  { label: "French Fries", to: "/categories/french-fries" },
  { label: "Frozen Momos", to: "/categories/frozen-momos" },
  { label: "Pizza Boxes & Liners", to: "/categories/pizza-boxes-liners" },
  { label: "Cheese & Dairy Products", to: "/categories/cheese-dairy-products" },
  { label: "Mayonnaise Dips & Spreads", to: "/categories/mayonnaise-dips-spreads" },
  { label: "Ice Cream & Frozen Desserts", to: "/categories/ice-cream-frozen-desserts" },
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
  const { recentSearches, addRecentSearch, clearRecentSearches, language, t } =
    useThemeLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchSuggestionsResponse | null>(null);
  const [listening, setListening] = useState(false);
  const [visualOpen, setVisualOpen] = useState(false);
  const [visualHint, setVisualHint] = useState("");
  const [visualBase64, setVisualBase64] = useState<string | undefined>(undefined);
  const [visualLoading, setVisualLoading] = useState(false);
  const [visualResult, setVisualResult] = useState<{
    note: string;
    items: CatalogPreviewItem[];
  } | null>(null);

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
    if (trimmed.length >= 2) {
      addRecentSearch(trimmed);
    }
    go(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/catalog");
  };

  const handleVoiceSearch = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        start: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        start: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      go("/assistant");
      return;
    }
    const rec = new SR();
    rec.lang = language === "te" ? "te-IN" : language === "hi" ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
      setListening(false);
      if (spoken) {
        setQuery(spoken);
        addRecentSearch(spoken);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleVisualFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const b64 = typeof reader.result === "string" ? reader.result : undefined;
      setVisualBase64(b64);
      setVisualOpen(true);
      setVisualLoading(true);
      try {
        const res = await runVisualProductSearch({
          imageBase64: b64,
          hint: visualHint || file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "),
        });
        setVisualResult({ note: res.note, items: res.items });
      } finally {
        setVisualLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVisualHintSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!visualHint.trim() && !visualBase64) return;
    setVisualLoading(true);
    try {
      const res = await runVisualProductSearch({
        imageBase64: visualBase64,
        hint: visualHint.trim(),
      });
      setVisualResult({ note: res.note, items: res.items });
    } finally {
      setVisualLoading(false);
    }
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
            placeholder={t.searchPlaceholder}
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
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold text-[#737373] hover:bg-[#F7F7F5] hover:text-[#171717]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleVoiceSearch}
            aria-label="Voice search"
            title="Voice search"
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition cursor-pointer ${
              listening
                ? "bg-rose-600 text-white animate-pulse"
                : "text-[#737373] hover:bg-[#F7F7F5] hover:text-[#171717]"
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setVisualOpen((v) => !v)}
            aria-label="Visual photo search"
            title="Find by product photo"
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition cursor-pointer ${
              visualOpen
                ? "bg-[#E5B842] text-[#070A11]"
                : "text-[#737373] hover:bg-[#F7F7F5] hover:text-[#171717]"
            }`}
          >
            <Camera className="h-4 w-4" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleVisualFile}
            className="hidden"
          />
          <button
            type="submit"
            className="min-h-[40px] shrink-0 rounded-lg bg-[#070A11] px-3.5 py-2 text-xs font-bold text-[#E5B842] cursor-pointer"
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
          {visualOpen && (
            <div className="rounded-2xl border border-[#E5B842]/60 bg-[#FBF7EB]/60 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#070A11]">
                  <Sparkles className="h-3.5 w-3.5 text-[#C59824]" />
                  Visual Product Match
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg bg-[#070A11] px-3 py-1.5 text-[11px] font-bold text-[#E5B842] cursor-pointer"
                >
                  Upload Photo
                </button>
              </div>
              <form onSubmit={handleVisualHintSearch} className="flex gap-2">
                <input
                  type="text"
                  value={visualHint}
                  onChange={(e) => setVisualHint(e.target.value)}
                  placeholder="Optional label hint (e.g. burger box, momos, fries)"
                  className="flex-1 rounded-xl border border-[#E2E1DC] bg-white px-3 py-1.5 text-xs text-[#171717]"
                />
                <button
                  type="submit"
                  className="rounded-xl border border-[#070A11] px-3 py-1.5 text-xs font-bold text-[#070A11] cursor-pointer"
                >
                  Match
                </button>
              </form>
              {visualLoading && (
                <p className="text-xs text-[#737373]">Analyzing photo against RAIS SKUs...</p>
              )}
              {visualResult && !visualLoading && (
                <div className="space-y-2">
                  <p className="text-[11px] text-[#737373]">{visualResult.note}</p>
                  {visualResult.items.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {visualResult.items.slice(0, 4).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => go(`/products/${p.slug}`)}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE9E4] bg-white p-2 text-left hover:border-[#070A11] cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[#171717]">
                              {p.name}
                            </div>
                            <div className="text-[10px] text-[#737373]">{p.packSize}</div>
                          </div>
                          <span className="shrink-0 text-xs font-extrabold text-[#070A11]">
                            {p.retailPricePaise ? formatPaiseToInr(p.promoPricePaise ?? p.retailPricePaise) : "Quote"}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {query.trim().length < 2 ? (
            <>
              {recentSearches.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#737373]">
                      <Clock className="h-3 w-3" />
                      Recent Searches
                    </h3>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => go(`/search?q=${encodeURIComponent(term)}`)}
                        className="rounded-lg border border-[#E6E5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#171717] hover:border-[#070A11] transition cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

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
                onClick={() => {
                  const trimmed = query.trim();
                  if (trimmed.length >= 2) addRecentSearch(trimmed);
                  go(`/search?q=${encodeURIComponent(trimmed)}`);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#070A11] py-2.5 text-xs font-bold text-[#E5B842] cursor-pointer"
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
