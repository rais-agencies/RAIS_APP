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
import { useAuth } from "../context/AuthContext";
import { fetchCatalogProducts } from "../lib/api";

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [draftQuery, setDraftQuery] = useState(searchParams.get("q") ?? "");
  const { user, loadingAuth } = useAuth();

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
    if (loadingAuth) return;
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
      .then(setData)
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Could not complete search",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [
    loadingAuth,
    user?.wholesaleApproved,
    state.q,
    state.fulfilment,
    state.category,
    state.brand,
    state.tag,
    state.availability,
    state.minPrice,
    state.maxPrice,
    state.sort,
    state.page,
  ]);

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
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <div className="rounded-xl border border-[#EAE9E4] bg-white p-6 sm:p-8 space-y-4">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-[#737373]"
        >
          <Link to="/" className="hover:text-[#171717]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-[#171717]">Search</span>
        </nav>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#171717]">
          {state.q
            ? `Search results for “${state.q}”`
            : "Search RAIS Packaging & Frozen Catalogue"}
        </h1>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col sm:flex-row gap-2.5 max-w-2xl"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]" />
            <input
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Search by product name, brand, category, or SKU..."
              className="w-full rounded-lg border border-[#E2E1DC] bg-[#F7F7F5] py-2.5 pl-10 pr-4 text-sm text-[#171717] focus:border-[#070A11] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#070A11] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#E5B842] hover:bg-slate-900 cursor-pointer"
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
