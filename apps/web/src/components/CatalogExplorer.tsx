import { useState, type FormEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type {
  CatalogAvailabilityFilter,
  CatalogPageResponse,
  CatalogSortOption,
  CatalogTagFilter,
  FulfilmentType,
} from "@rais/shared";
import { ProductPreviewCard } from "./ProductPreviewCard";

export interface CatalogUiState {
  q: string;
  fulfilment: FulfilmentType | "ALL";
  category: string;
  brand: string;
  tag: CatalogTagFilter;
  availability: CatalogAvailabilityFilter;
  minPrice: string;
  maxPrice: string;
  sort: CatalogSortOption;
  page: number;
}

interface CatalogExplorerProps {
  data: CatalogPageResponse | null;
  loading: boolean;
  error: string | null;
  state: CatalogUiState;
  lockCategory?: boolean;
  onUpdateState: (patch: Partial<CatalogUiState>, resetPage?: boolean) => void;
  onResetAll: () => void;
}

export function CatalogExplorer({
  data,
  loading,
  error,
  state,
  lockCategory = false,
  onUpdateState,
  onResetAll,
}: CatalogExplorerProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [minDraft, setMinDraft] = useState(state.minPrice);
  const [maxDraft, setMaxDraft] = useState(state.maxPrice);

  const handlePriceApply = (e: FormEvent) => {
    e.preventDefault();
    onUpdateState({ minPrice: minDraft.trim(), maxPrice: maxDraft.trim() });
  };

  const hasActiveFilters =
    state.q.trim().length > 0 ||
    state.fulfilment !== "ALL" ||
    (!lockCategory && state.category.length > 0) ||
    state.brand.length > 0 ||
    state.tag !== "all" ||
    state.availability !== "all" ||
    state.minPrice.length > 0 ||
    state.maxPrice.length > 0;

  const renderFilterControls = () => (
    <div className="space-y-6 text-sm">
      {/* Fulfilment Group */}
      {!lockCategory && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Delivery Group
          </h3>
          <div className="mt-2.5 space-y-1.5">
            {(
              [
                {
                  key: "ALL",
                  label: "All Products",
                  count: data?.facets.fulfilmentCounts.all,
                },
                {
                  key: "NATIONAL_PACKAGING",
                  label: "Packaging (Pan-India)",
                  count: data?.facets.fulfilmentCounts.packaging,
                },
                {
                  key: "LOCAL_FROZEN",
                  label: "Frozen (50 km Rayachoty)",
                  count: data?.facets.fulfilmentCounts.frozen,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() =>
                  onUpdateState({ fulfilment: opt.key, category: "" })
                }
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  state.fulfilment === opt.key
                    ? "bg-[#070A11] text-[#E5B842]"
                    : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span>{opt.label}</span>
                {opt.count !== undefined && (
                  <span className="opacity-80">{opt.count}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Category Filter */}
      {!lockCategory && data && data.facets.categories.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Category
          </h3>
          <div className="mt-2.5 max-h-60 space-y-1 overflow-y-auto pr-1">
            <button
              type="button"
              onClick={() => onUpdateState({ category: "" })}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                state.category === ""
                  ? "bg-amber-50 font-bold text-[#070A11] ring-1 ring-[#E5B842]"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span>All Categories</span>
            </button>
            {data.facets.categories
              .filter(
                (cat) =>
                  state.fulfilment === "ALL" ||
                  cat.fulfilmentType === state.fulfilment,
              )
              .map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    onUpdateState({
                      category: state.category === cat.slug ? "" : cat.slug,
                    })
                  }
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer ${
                    state.category === cat.slug
                      ? "bg-amber-50 font-bold text-[#070A11] ring-1 ring-[#E5B842]"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="ml-2 shrink-0 text-[11px] text-slate-400">
                    {cat.productCount}
                  </span>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Brand Filter */}
      {data && data.facets.brands.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Brand
          </h3>
          <div className="mt-2.5 space-y-1">
            <button
              type="button"
              onClick={() => onUpdateState({ brand: "" })}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                state.brand === ""
                  ? "bg-amber-50 font-bold text-[#070A11] ring-1 ring-[#E5B842]"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span>All Brands</span>
            </button>
            {data.facets.brands.map((brand) => (
              <button
                key={brand.id}
                type="button"
                onClick={() =>
                  onUpdateState({
                    brand: state.brand === brand.slug ? "" : brand.slug,
                  })
                }
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer ${
                  state.brand === brand.slug
                    ? "bg-amber-50 font-bold text-[#070A11] ring-1 ring-[#E5B842]"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span className="truncate">{brand.name}</span>
                <span className="ml-2 shrink-0 text-[11px] text-slate-400">
                  {brand.productCount ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Highlight Tags */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Collections
        </h3>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(
            [
              { key: "all", label: "All" },
              { key: "featured", label: "Featured" },
              { key: "best_seller", label: "Best Sellers" },
              { key: "new_arrival", label: "New Arrivals" },
              { key: "offers", label: "Special Offers" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => onUpdateState({ tag: t.key })}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                state.tag === t.key
                  ? "border-[#070A11] bg-[#070A11] text-[#E5B842]"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Availability & Pricing Status */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Availability
        </h3>
        <div className="mt-2.5 space-y-1">
          {(
            [
              { key: "all", label: "Show All Listings" },
              { key: "in_stock", label: "In Stock Only" },
              { key: "priced_only", label: "Priced Items Only" },
            ] as const
          ).map((avail) => (
            <button
              key={avail.key}
              type="button"
              onClick={() => onUpdateState({ availability: avail.key })}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer ${
                state.availability === avail.key
                  ? "bg-amber-50 font-bold text-[#070A11] ring-1 ring-[#E5B842]"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span>{avail.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Retail Price (INR)
        </h3>
        <form onSubmit={handlePriceApply} className="mt-2.5 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              value={minDraft}
              onChange={(e) => setMinDraft(e.target.value)}
              placeholder="Min ₹"
              aria-label="Minimum price in rupees"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs focus:border-[#070A11] focus:bg-white focus:outline-none"
            />
            <input
              type="number"
              min={0}
              value={maxDraft}
              onChange={(e) => setMaxDraft(e.target.value)}
              placeholder="Max ₹"
              aria-label="Maximum price in rupees"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs focus:border-[#070A11] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg border border-slate-200 bg-slate-100 py-1.5 text-xs font-semibold text-[#070A11] hover:bg-slate-200 cursor-pointer"
          >
            Apply Price Range
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:col-span-3">
        <div className="sticky top-36 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="text-sm font-bold text-[#070A11]">Filters</span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setMinDraft("");
                  setMaxDraft("");
                  onResetAll();
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
          {renderFilterControls()}
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:col-span-9 space-y-5">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="inline-flex lg:hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#070A11] cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </button>
            <div className="text-xs sm:text-sm text-slate-600">
              {loading
                ? "Loading products..."
                : `${data?.pagination.total ?? 0} item(s) found`}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="catalog-sort"
              className="text-xs font-semibold text-slate-500"
            >
              Sort:
            </label>
            <select
              id="catalog-sort"
              value={state.sort}
              onChange={(e) =>
                onUpdateState({ sort: e.target.value as CatalogSortOption })
              }
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#070A11] focus:border-[#070A11] focus:outline-none"
            >
              <option value="popular">Popularity &amp; Featured</option>
              <option value="newest">Newest Arrivals</option>
              <option value="name_asc">Name: A to Z</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Mobile Filter Drawer */}
        {mobileFiltersOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-black/50 lg:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileFiltersOpen(false);
            }}
          >
            <div className="h-full w-80 max-w-full overflow-y-auto bg-white p-5 shadow-2xl">
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-base font-bold text-[#070A11]">
                  Filter Products
                </span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderFilterControls()}
              <div className="mt-6 flex gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setMinDraft("");
                    setMaxDraft("");
                    onResetAll();
                    setMobileFiltersOpen(false);
                  }}
                  className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="flex-1 rounded-xl bg-[#070A11] py-2.5 text-xs font-bold text-[#E5B842]"
                >
                  Show Results
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
          >
            {error}
          </div>
        )}

        {/* Grid */}
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : data && data.items.length > 0 ? (
          <>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {data.items.map((item) => (
                <ProductPreviewCard key={item.id} item={item} />
              ))}
            </div>

            {/* Pagination */}
            {data.pagination.totalPages > 1 && (
              <nav
                aria-label="Pagination"
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3"
              >
                <button
                  type="button"
                  disabled={data.pagination.page <= 1}
                  onClick={() =>
                    onUpdateState({ page: data.pagination.page - 1 }, false)
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#070A11] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>

                <span className="text-xs font-semibold text-slate-600">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>

                <button
                  type="button"
                  disabled={data.pagination.page >= data.pagination.totalPages}
                  onClick={() =>
                    onUpdateState({ page: data.pagination.page + 1 }, false)
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#070A11] disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white py-16 px-6 text-center">
            <SearchX className="h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-bold text-[#070A11]">
              No matching products found
            </h3>
            <p className="mt-1 max-w-md text-xs text-slate-600">
              Try clearing active filters, expanding the price range, or searching
              for pizza boxes, paper cups, fries, nuggets, or momos.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setMinDraft("");
                  setMaxDraft("");
                  onResetAll();
                }}
                className="mt-4 rounded-xl bg-[#070A11] px-4 py-2.5 text-xs font-bold text-[#E5B842] cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
