import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { ChevronRight, Search } from "lucide-react";
import type {
  CatalogAvailabilityFilter,
  CatalogPageResponse,
  CatalogSortOption,
  CatalogTagFilter,
  FulfilmentType,
} from "@rais/shared";
import {
  CatalogExplorer,
  type CatalogUiState,
} from "../components/CatalogExplorer";
import { fetchCatalogProducts } from "../lib/api";

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [draftQuery, setDraftQuery] = useState(searchParams.get("q") ?? "");

  const state: CatalogUiState = useMemo(
    () => ({
      q: searchParams.get("q") ?? "",
      fulfilment:
        (searchParams.get("fulfilment") as FulfilmentType | "ALL") || "ALL",
      category: searchParams.get("category") ?? "",
      brand: searchParams.get("brand") ?? "",
      tag: (searchParams.get("tag") as CatalogTagFilter) || "all",
      availability:
        (searchParams.get("availability") as CatalogAvailabilityFilter) || "all",
      minPrice: searchParams.get("minPrice") ?? "",
      maxPrice: searchParams.get("maxPrice") ?? "",
      sort: (searchParams.get("sort") as CatalogSortOption) || "popular",
      page: Math.max(Number(searchParams.get("page") ?? "1") || 1, 1),
    }),
    [searchParams],
  );

  useEffect(() => {
    setDraftQuery(state.q);
  }, [state.q]);

  const [data, setData] = useState<CatalogPageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const minNum = state.minPrice ? Number(state.minPrice) : undefined;
    const maxNum = state.maxPrice ? Number(state.maxPrice) : undefined;

    fetchCatalogProducts(
      {
        q: state.q,
        fulfilment: state.fulfilment,
        category: state.category,
        brand: state.brand,
        tag: state.tag,
        availability: state.availability,
        minPrice: minNum,
        maxPrice: maxNum,
        sort: state.sort,
        page: state.page,
        limit: 12,
      },
      controller.signal,
    )
      .then((res) => setData(res))
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Search failed");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [state]);

  const updateState = useCallback(
    (patch: Partial<CatalogUiState>, resetPage = true) => {
      const next = new URLSearchParams(searchParams);
      const merged: CatalogUiState = {
        ...state,
        ...patch,
        page: resetPage ? 1 : (patch.page ?? state.page),
      };

      const setOrDelete = (key: string, val: string, defaultVal = "") => {
        if (!val || val === defaultVal) {
          next.delete(key);
        } else {
          next.set(key, val);
        }
      };

      setOrDelete("q", merged.q);
      setOrDelete("fulfilment", merged.fulfilment, "ALL");
      setOrDelete("category", merged.category);
      setOrDelete("brand", merged.brand);
      setOrDelete("tag", merged.tag, "all");
      setOrDelete("availability", merged.availability, "all");
      setOrDelete("minPrice", merged.minPrice);
      setOrDelete("maxPrice", merged.maxPrice);
      setOrDelete("sort", merged.sort, "popular");
      setOrDelete("page", merged.page > 1 ? String(merged.page) : "");

      setSearchParams(next);
    },
    [searchParams, setSearchParams, state],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateState({ q: draftQuery.trim() });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#070A11] p-6 sm:p-8 text-white space-y-4">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-slate-400"
        >
          <Link to="/" className="hover:text-[#E5B842]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-white font-medium">Search</span>
        </nav>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          {state.q
            ? `Search results for “${state.q}”`
            : "Search RAIS Packaging & Frozen Catalogue"}
        </h1>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col sm:flex-row gap-2.5 max-w-2xl"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Search by product name, category, brand, or SKU..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-3 pl-10 pr-4 text-sm text-white placeholder:text-slate-400 focus:border-[#E5B842] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#E5B842] px-5 py-3 text-sm font-bold text-[#070A11] hover:bg-[#f0c75a] cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>

      <CatalogExplorer
        data={data}
        loading={loading}
        error={error}
        state={state}
        onUpdateState={updateState}
        onResetAll={() => {
          setDraftQuery("");
          setSearchParams(new URLSearchParams());
        }}
      />
    </div>
  );
}
