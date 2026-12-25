import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft, ChevronRight, Snowflake, Truck } from "lucide-react";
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
import { useAuth } from "../context/AuthContext";
import { useDelivery } from "../context/DeliveryContext";
import { fetchCatalogProducts, fetchCategoryPage } from "../lib/api";

export function CatalogPage() {
  const { slug: categorySlugParam } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, loadingAuth } = useAuth();
  const { activeDelivery } = useDelivery();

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
      deliverableOnly: searchParams.get("deliverableOnly") === "1",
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
    if (loadingAuth) return;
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
              deliverableOnly: state.deliverableOnly,
              pincode: activeDelivery?.pincode,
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
              deliverableOnly: state.deliverableOnly,
              pincode: activeDelivery?.pincode,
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
          err instanceof Error ? err.message : "Unable to load product catalog",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void load();
    return () => controller.abort();
  }, [
    categorySlugParam,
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
    state.deliverableOnly,
    activeDelivery?.pincode,
    state.sort,
    state.page,
  ]);

  const updateState = useCallback(
    (patch: Partial<CatalogUiState>, resetPage = true) => {
      if (categorySlugParam && patch.category !== undefined) {
        if (!patch.category) {
          navigate("/catalog");
          return;
        }
        if (patch.category !== categorySlugParam) {
          navigate(`/categories/${encodeURIComponent(patch.category)}`);
          return;
        }
      }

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
      setOrDelete("deliverableOnly", merged.deliverableOnly ? "1" : "");
      setOrDelete("sort", merged.sort, "popular");
      setOrDelete("page", merged.page > 1 ? String(merged.page) : "");

      setSearchParams(next);
    },
    [categorySlugParam, navigate, searchParams, setSearchParams, state],
  );

  const resetAll = useCallback(() => {
    setSearchParams(new URLSearchParams());
  }, [setSearchParams]);

  const title = categoryMeta
    ? categoryMeta.name
    : state.fulfilment === "NATIONAL_PACKAGING"
      ? "Packaging & Food-Service Supplies"
      : state.fulfilment === "LOCAL_FROZEN"
        ? "Frozen Food Essentials"
        : "RAIS Store Catalogue";

  const isFrozenHeader =
    categoryMeta?.fulfilmentType === "LOCAL_FROZEN" ||
    state.fulfilment === "LOCAL_FROZEN";

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 pt-3 sm:pt-6 space-y-3 sm:space-y-6">
      {/* Compact Native App Sub-Header on Mobile */}
      <div className="flex items-center justify-between gap-2 lg:hidden">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="tap-spring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[#171717] dark:border-white/15 dark:bg-[#111827] dark:text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="font-display truncate text-lg font-bold text-[#171717] dark:text-white">
            {categoryMeta ? categoryMeta.name : state.fulfilment === "LOCAL_FROZEN" ? "Frozen Foods" : state.fulfilment === "NATIONAL_PACKAGING" ? "Packaging" : "Catalogue"}
          </h1>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold ${
            isFrozenHeader
              ? "bg-[#F0F9FF] text-[#0284C7] dark:bg-sky-950/60 dark:text-[#38BDF8]"
              : "bg-[#FBF7EB] text-[#8F6B13] dark:bg-[#E5B842]/15 dark:text-[#E5B842]"
          }`}
        >
          {isFrozenHeader ? (
            <Snowflake className="h-3 w-3" />
          ) : (
            <Truck className="h-3 w-3" />
          )}
          {isFrozenHeader ? "50 km" : state.fulfilment === "NATIONAL_PACKAGING" || categoryMeta ? "All India" : "All Zones"}
        </span>
      </div>

      {/* Desktop Breadcrumb Header */}
      <header className="hidden lg:block rounded-2xl border border-[#EAE9E4] bg-white p-6 dark:border-white/10 dark:bg-[#111827]">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-[#737373]"
        >
          <Link to="/" className="hover:text-[#171717] dark:hover:text-white">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link to="/catalog" className="hover:text-[#171717] dark:hover:text-white">
            Catalogue
          </Link>
          {categoryMeta && (
            <>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="font-semibold text-[#171717] dark:text-white">
                {categoryMeta.name}
              </span>
            </>
          )}
        </nav>

        <div className="mt-3 flex flex-row items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#171717] dark:text-white">
              {title}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#737373] dark:text-slate-400">
              {categoryMeta?.description ??
                "Browse nationwide food packaging supplies and 50 km Rayachoty local frozen essentials."}
            </p>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-xs font-bold ${
              isFrozenHeader
                ? "bg-[#F0F9FF] text-[#0284C7] ring-1 ring-[#38BDF8]/40 dark:bg-sky-950/60 dark:text-[#38BDF8]"
                : "bg-[#FBF7EB] text-[#8F6B13] ring-1 ring-[#E5B842]/50 dark:bg-[#E5B842]/15 dark:text-[#E5B842]"
            }`}
          >
            {isFrozenHeader ? (
              <Snowflake className="h-3.5 w-3.5" />
            ) : (
              <Truck className="h-3.5 w-3.5" />
            )}
            {isFrozenHeader
              ? "Local Delivery · Within 50 km"
              : state.fulfilment === "NATIONAL_PACKAGING" || categoryMeta
                ? "Nationwide Courier Shipping"
                : "Packaging & Frozen Store"}
          </span>
        </div>
      </header>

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
