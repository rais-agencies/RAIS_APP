import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { ChevronRight, Package, Snowflake } from "lucide-react";
import type {
  CatalogAvailabilityFilter,
  CatalogPageResponse,
  CatalogSortOption,
  CatalogTagFilter,
  CategorySummary,
  FulfilmentType,
} from "@rais/shared";
import {
  CatalogExplorer,
  type CatalogUiState,
} from "../components/CatalogExplorer";
import { fetchCatalogProducts, fetchCategoryPage } from "../lib/api";

export function CatalogPage() {
  const { slug: categorySlugParam } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const state: CatalogUiState = useMemo(
    () => ({
      q: searchParams.get("q") ?? "",
      fulfilment:
        (searchParams.get("fulfilment") as FulfilmentType | "ALL") || "ALL",
      category: categorySlugParam ?? searchParams.get("category") ?? "",
      brand: searchParams.get("brand") ?? "",
      tag: (searchParams.get("tag") as CatalogTagFilter) || "all",
      availability:
        (searchParams.get("availability") as CatalogAvailabilityFilter) || "all",
      minPrice: searchParams.get("minPrice") ?? "",
      maxPrice: searchParams.get("maxPrice") ?? "",
      sort: (searchParams.get("sort") as CatalogSortOption) || "popular",
      page: Math.max(Number(searchParams.get("page") ?? "1") || 1, 1),
    }),
    [categorySlugParam, searchParams],
  );

  const [categoryMeta, setCategoryMeta] = useState<CategorySummary | null>(null);
  const [data, setData] = useState<CatalogPageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const minNum = state.minPrice ? Number(state.minPrice) : undefined;
    const maxNum = state.maxPrice ? Number(state.maxPrice) : undefined;

    const load = async () => {
      try {
        if (categorySlugParam) {
          const res = await fetchCategoryPage(
            categorySlugParam,
            {
              q: state.q,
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
          );
          setCategoryMeta(res.category);
          setData({
            items: res.items,
            pagination: res.pagination,
            facets: res.facets,
          });
        } else {
          setCategoryMeta(null);
          const res = await fetchCatalogProducts(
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
          );
          setData(res);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to load catalogue",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void load();
    return () => controller.abort();
  }, [categorySlugParam, state]);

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
      if (!categorySlugParam) {
        setOrDelete("fulfilment", merged.fulfilment, "ALL");
        setOrDelete("category", merged.category);
      }
      setOrDelete("brand", merged.brand);
      setOrDelete("tag", merged.tag, "all");
      setOrDelete("availability", merged.availability, "all");
      setOrDelete("minPrice", merged.minPrice);
      setOrDelete("maxPrice", merged.maxPrice);
      setOrDelete("sort", merged.sort, "popular");
      setOrDelete("page", merged.page > 1 ? String(merged.page) : "");

      setSearchParams(next);
    },
    [categorySlugParam, searchParams, setSearchParams, state],
  );

  const resetAll = useCallback(() => {
    setSearchParams(new URLSearchParams());
  }, [setSearchParams]);

  const title = categoryMeta
    ? categoryMeta.name
    : state.fulfilment === "NATIONAL_PACKAGING"
      ? "Food-Service Packaging (Pan-India)"
      : state.fulfilment === "LOCAL_FROZEN"
        ? "Frozen Foods (50 km Rayachoty)"
        : "RAIS Product Catalogue";

  const isFrozenHeader =
    categoryMeta?.fulfilmentType === "LOCAL_FROZEN" ||
    state.fulfilment === "LOCAL_FROZEN";

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Page Hero Header */}
      <div className="rounded-3xl bg-[#070A11] p-6 sm:p-8 text-white">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-slate-400"
        >
          <Link to="/" className="hover:text-[#E5B842]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link to="/catalog" className="hover:text-[#E5B842]">
            Catalogue
          </Link>
          {categoryMeta && (
            <>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="text-white font-medium">{categoryMeta.name}</span>
            </>
          )}
        </nav>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
              isFrozenHeader
                ? "bg-[#38BDF8]/15 text-[#38BDF8] ring-1 ring-[#38BDF8]/40"
                : "bg-[#E5B842]/15 text-[#E5B842] ring-1 ring-[#E5B842]/40"
            }`}
          >
            {isFrozenHeader ? (
              <Snowflake className="h-3.5 w-3.5" />
            ) : (
              <Package className="h-3.5 w-3.5" />
            )}
            {isFrozenHeader
              ? "50 km Rayachoty Cold-Chain"
              : state.fulfilment === "NATIONAL_PACKAGING" || categoryMeta
                ? "Pan-India Courier Fulfilment"
                : "Packaging & Frozen Catalogue"}
          </span>
        </div>

        <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight">
          {title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
          {categoryMeta?.description ??
            "Browse food-service packaging and local cold-chain frozen products with server-backed filters, retail availability, and delivery eligibility."}
        </p>
      </div>

      <CatalogExplorer
        data={data}
        loading={loading}
        error={error}
        state={state}
        lockCategory={Boolean(categorySlugParam)}
        onUpdateState={updateState}
        onResetAll={resetAll}
      />
    </div>
  );
}
