import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  MapPin,
  RotateCcw,
  SearchX,
  SlidersHorizontal,
  Snowflake,
  Tag,
  Truck,
  X,
} from "lucide-react";
import type {
  CatalogAvailabilityFilter,
  CatalogPageResponse,
  CatalogSortOption,
  CatalogTagFilter,
  FulfilmentType,
} from "@rais/shared";
import { useDelivery } from "../context/DeliveryContext";
import { EmptyState } from "./EmptyState";
import { ProductPreviewCard } from "./ProductPreviewCard";
import { CatalogGridSkeleton } from "./Skeletons";

const SUB_VERTICAL_CHIPS: Record<string, string[]> = {
  "french-fries": ["6mm", "9mm", "Masala", "Smiles"],
  "frozen-momos": ["Chicken", "Veg", "Paneer", "TRIKEN"],
  "pizza-boxes-liners": ["8x8", "9x9", "10x10", "Butter Paper"],
  "burger-snack-boxes": ["4x4", "5x5", "Bucket", "Chicken"],
  "cheese-dairy-products": ["Mozzarella", "Slices", "Paneer", "Cream", "Butter"],
  "frozen-chicken-products": ["Nuggets", "Strips", "Patty", "Popcorn"],
  "frozen-veg-products": ["Patty", "Tikki", "Paneer", "Spring Roll"],
  "mayonnaise-dips-spreads": ["Classic", "Tandoori", "Cheese", "Sachets"],
  "tomato-ketchup-sauces": ["Pizza", "Ketchup", "5 KG", "Chilli"],
  "mojito-syrups-fruit-crushes": ["Manama", "Crush", "Chocolate", "Mojito"],
};

export interface CatalogUiState {
  q: string;
  fulfilment: FulfilmentType | "ALL";
  category: string;
  brand: string;
  tag: CatalogTagFilter;
  availability: CatalogAvailabilityFilter;
  minPrice: string;
  maxPrice: string;
  deliverableOnly?: boolean;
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
  const { activeDelivery, setPinModalOpen } = useDelivery();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [minDraft, setMinDraft] = useState(state.minPrice);
  const [maxDraft, setMaxDraft] = useState(state.maxPrice);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (brandModalOpen) setBrandModalOpen(false);
        if (mobileFiltersOpen) setMobileFiltersOpen(false);
      }
    };
    const onCloseOverlay = (event: Event) => {
      if (brandModalOpen || mobileFiltersOpen) {
        event.preventDefault();
        setBrandModalOpen(false);
        setMobileFiltersOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("rais:close-overlay", onCloseOverlay);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("rais:close-overlay", onCloseOverlay);
    };
  }, [brandModalOpen, mobileFiltersOpen]);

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
    Boolean(state.deliverableOnly) ||
    state.minPrice.length > 0 ||
    state.maxPrice.length > 0;

  const visibleCategories =
    data?.facets.categories.filter(
      (cat) =>
        state.fulfilment === "ALL" ||
        cat.fulfilmentType === state.fulfilment,
    ) ?? [];

  const renderFilterExtras = () => (
    <div className="space-y-5 text-xs">
      {/* Delivery Group */}
      {!lockCategory && (
        <div className="space-y-2">
          <div className="font-bold uppercase tracking-wider text-[#737373]">
            Delivery Type
          </div>
          <div className="grid gap-1.5">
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
                className={`flex items-center justify-between rounded-lg px-3 py-2 font-semibold transition cursor-pointer ${
                  state.fulfilment === opt.key
                    ? "bg-[#070A11] text-[#E5B842]"
                    : "bg-[#F7F7F5] text-[#171717] hover:bg-[#EAE9E4]"
                }`}
              >
                <span>{opt.label}</span>
                {opt.count !== undefined && (
                  <span className="opacity-75">{opt.count}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Collections */}
      <div className="space-y-2">
        <div className="font-bold uppercase tracking-wider text-[#737373]">
          Collections
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "all", label: "All" },
              { key: "featured", label: "Featured" },
              { key: "best_seller", label: "Best Sellers" },
              { key: "deal_of_day", label: "Deal of the Day" },
              { key: "offers", label: "Pack Deals" },
              { key: "new_arrival", label: "New Arrivals" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => onUpdateState({ tag: t.key })}
              className={`rounded-lg border px-2.5 py-1 font-semibold cursor-pointer ${
                state.tag === t.key
                  ? "border-[#070A11] bg-[#070A11] text-[#E5B842]"
                  : "border-[#EAE9E4] bg-white text-[#171717]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Availability */}
      <div className="space-y-2">
        <div className="font-bold uppercase tracking-wider text-[#737373]">
          Availability
        </div>
        <div className="grid gap-1">
          {(
            [
              { key: "all", label: "All Listings" },
              { key: "in_stock", label: "In Stock Only" },
              { key: "priced_only", label: "Configured Retail Price" },
            ] as const
          ).map((avail) => (
            <button
              key={avail.key}
              type="button"
              onClick={() => onUpdateState({ availability: avail.key })}
              className={`rounded-lg px-2.5 py-1.5 text-left font-medium cursor-pointer ${
                state.availability === avail.key
                  ? "bg-[#FBF7EB] font-bold text-[#070A11] ring-1 ring-[#E5B842]"
                  : "text-[#737373] hover:bg-[#F7F7F5]"
              }`}
            >
              {avail.label}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="space-y-2">
        <div className="font-bold uppercase tracking-wider text-[#737373]">
          Price Range (₹)
        </div>
        <form onSubmit={handlePriceApply} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              value={minDraft}
              onChange={(e) => setMinDraft(e.target.value)}
              placeholder="Min ₹"
              className="w-full rounded-lg border border-[#E2E1DC] bg-[#F7F7F5] px-2.5 py-1.5 text-xs focus:border-[#070A11] focus:bg-white focus:outline-none"
            />
            <input
              type="number"
              min={0}
              value={maxDraft}
              onChange={(e) => setMaxDraft(e.target.value)}
              placeholder="Max ₹"
              className="w-full rounded-lg border border-[#E2E1DC] bg-[#F7F7F5] px-2.5 py-1.5 text-xs focus:border-[#070A11] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg border border-[#E2E1DC] bg-[#F7F7F5] py-1.5 font-semibold text-[#171717] hover:border-[#070A11]"
          >
            Apply Price
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-w-0 space-y-5">
      {/* Mobile Scrollable Category Tabs (Inspired by NYORK mobile UX) */}
      {visibleCategories.length > 0 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 lg:hidden">
          <button
            type="button"
            onClick={() => onUpdateState({ category: "" })}
            className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              state.category === ""
                ? "bg-[#070A11] text-[#E5B842]"
                : "border border-[#EAE9E4] bg-white text-[#171717]"
            }`}
          >
            All Categories
          </button>
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() =>
                onUpdateState({
                  category: state.category === cat.slug ? "" : cat.slug,
                })
              }
              className={`tap-spring inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                state.category === cat.slug
                  ? "bg-[#070A11] text-[#E5B842] shadow-xs"
                  : "border border-[#EAE9E4] bg-white text-[#171717] hover:border-[#070A11]/40"
              }`}
            >
              <img
                src={
                  cat.imageUrl ||
                  (cat.fulfilmentType === "LOCAL_FROZEN"
                    ? "/assets/placeholders/frozen-coldchain-view.svg"
                    : "/assets/placeholders/packaging-spec-view.svg")
                }
                alt=""
                className="h-5 w-5 shrink-0 rounded-md object-cover bg-white"
              />
              <span>{cat.name}</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Desktop NYORK-style Left Category Rail + Filters */}
        <aside className="hidden lg:block lg:col-span-3 space-y-4 sticky top-28">
          {visibleCategories.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-[#EAE9E4] bg-white">
              <div className="border-b border-[#F2F1EC] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#737373]">
                Categories
              </div>
              <div className="max-h-96 divide-y divide-[#F7F7F5] overflow-y-auto">
                <button
                  type="button"
                  onClick={() => onUpdateState({ category: "" })}
                  className={`relative flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-semibold transition cursor-pointer ${
                    state.category === ""
                      ? "bg-[#FBF7EB] font-bold text-[#070A11]"
                      : "text-[#171717] hover:bg-[#F7F7F5]"
                  }`}
                >
                  <span>All Departments</span>
                  {state.category === "" && (
                    <span className="absolute right-0 top-1 bottom-1 w-1 rounded-l bg-[#E5B842]" />
                  )}
                </button>
                {visibleCategories.map((cat) => {
                  const active = state.category === cat.slug;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        onUpdateState({
                          category: active ? "" : cat.slug,
                        })
                      }
                      className={`relative flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs transition cursor-pointer ${
                        active
                          ? "bg-[#FBF7EB] font-bold text-[#070A11]"
                          : "font-medium text-[#171717] hover:bg-[#F7F7F5]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={
                            cat.imageUrl ||
                            (cat.fulfilmentType === "LOCAL_FROZEN"
                              ? "/assets/placeholders/frozen-coldchain-view.svg"
                              : "/assets/placeholders/packaging-spec-view.svg")
                          }
                          alt=""
                          className="h-7 w-7 shrink-0 rounded-lg border border-[#EAE9E4] object-cover bg-white"
                        />
                        <span className="truncate">{cat.name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0 text-[11px] text-[#737373]">
                        {cat.fulfilmentType === "LOCAL_FROZEN" ? (
                          <Snowflake className="h-3 w-3 text-[#0284C7]" />
                        ) : (
                          <Truck className="h-3 w-3 text-[#C59824]" />
                        )}
                        {cat.productCount}
                      </span>
                      {active && (
                        <span className="absolute right-0 top-1 bottom-1 w-1 rounded-l bg-[#E5B842]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-[#EAE9E4] bg-white p-4">
            <div className="mb-4 flex items-center justify-between border-b border-[#F2F1EC] pb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#171717]">
                Refine Selection
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setMinDraft("");
                    setMaxDraft("");
                    onResetAll();
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
            {renderFilterExtras()}
          </div>
        </aside>

        {/* Right Product Workspace */}
        <div className="lg:col-span-9 min-w-0 space-y-3">
          {/* Ultra-Compact Sticky Single-Row Toolbar on Mobile */}
          <div
            id="brands"
            className="sticky top-[102px] lg:static z-20 scroll-mt-36 rounded-xl border border-black/8 bg-white/95 backdrop-blur-md px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-2xs dark:border-white/10 dark:bg-[#111827]/95"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="inline-flex lg:hidden h-8 shrink-0 items-center gap-1 rounded-full bg-[#F4F4F2] px-2.5 text-[11px] font-bold text-[#171717] dark:bg-white/10 dark:text-white"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Filters
                </button>

                {data && data.facets.brands.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBrandModalOpen(true)}
                    className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition cursor-pointer ${
                      state.brand
                        ? "bg-[#070A11] text-[#E5B842]"
                        : "bg-[#F4F4F2] text-[#171717] dark:bg-white/10 dark:text-white"
                    }`}
                  >
                    <Tag className="h-3 w-3" />
                    <span>
                      {state.brand
                        ? data.facets.brands.find((b) => b.slug === state.brand)
                            ?.name ?? state.brand
                        : "Brands"}
                    </span>
                    <ChevronDown className="h-3 w-3" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onUpdateState({
                      tag: state.tag === "best_seller" ? "all" : "best_seller",
                    })
                  }
                  className={`h-8 shrink-0 rounded-full px-2.5 text-[11px] font-bold transition cursor-pointer ${
                    state.tag === "best_seller"
                      ? "bg-[#070A11] text-[#E5B842]"
                      : "bg-[#F4F4F2] text-[#737373] hover:text-[#171717] dark:bg-white/10 dark:text-slate-300"
                  }`}
                >
                  Best Sellers
                </button>

                <span className="hidden sm:inline text-xs font-semibold text-[#737373] pl-1 whitespace-nowrap">
                  {loading
                    ? "..."
                    : `${data?.pagination.total ?? 0} ${
                        (data?.pagination.total ?? 0) === 1 ? "item" : "items"
                      }`}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <div
                  className="inline-flex rounded-full bg-[#F4F4F2] dark:bg-white/10 p-0.5"
                  role="group"
                  aria-label="Product view layout"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    aria-label="Grid view"
                    aria-pressed={viewMode === "grid"}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer ${
                      viewMode === "grid"
                        ? "bg-[#070A11] text-[#E5B842]"
                        : "text-[#737373] hover:text-[#171717] dark:text-slate-300"
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    aria-label="List view"
                    aria-pressed={viewMode === "list"}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer ${
                      viewMode === "list"
                        ? "bg-[#070A11] text-[#E5B842]"
                        : "text-[#737373] hover:text-[#171717] dark:text-slate-300"
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>

                <select
                  id="catalog-sort"
                  aria-label="Sort products"
                  value={state.sort}
                  onChange={(e) =>
                    onUpdateState({ sort: e.target.value as CatalogSortOption })
                  }
                  className="h-8 max-w-[115px] sm:max-w-none rounded-full border-none bg-[#F4F4F2] dark:bg-white/10 px-2.5 text-[11px] font-bold text-[#171717] dark:text-white focus:outline-none"
                >
                  <option value="popular">Popular</option>
                  <option value="newest">Newest</option>
                  <option value="name_asc">A to Z</option>
                  <option value="price_asc">Low–High</option>
                  <option value="price_desc">High–Low</option>
                </select>
              </div>
            </div>
          </div>

          {/* Sub-Vertical Quick Filter Strip (Hyperpure-inspired 1-tap drilldown) */}
          {state.category && SUB_VERTICAL_CHIPS[state.category] && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => onUpdateState({ q: "" })}
                className={`h-7 shrink-0 rounded-full px-2.5 text-[11px] font-bold transition cursor-pointer ${
                  state.q === ""
                    ? "bg-[#070A11] text-[#E5B842] dark:bg-[#E5B842] dark:text-[#070A11]"
                    : "border border-black/8 bg-white text-[#737373] dark:border-white/10 dark:bg-[#111827] dark:text-slate-300"
                }`}
              >
                All
              </button>
              {(SUB_VERTICAL_CHIPS[state.category] ?? []).map((chip) => {
                const activeChip =
                  state.q.trim().toLowerCase() === chip.toLowerCase();
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => onUpdateState({ q: activeChip ? "" : chip })}
                    className={`h-7 shrink-0 rounded-full px-2.5 text-[11px] font-bold transition cursor-pointer ${
                      activeChip
                        ? "bg-[#070A11] text-[#E5B842] dark:bg-[#E5B842] dark:text-[#070A11]"
                        : "border border-black/8 bg-white text-[#171717] hover:border-[#E5B842] dark:border-white/10 dark:bg-[#111827] dark:text-slate-200"
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
            >
              {error}
            </div>
          )}

          {/* Product Grid: 2-Column Mobile, 3-Column Desktop beside Rail */}
          {loading ? (
            <CatalogGridSkeleton count={6} viewMode={viewMode} />
          ) : data && data.items.length > 0 ? (
            <>
              <div
                className={
                  viewMode === "list"
                    ? "grid grid-cols-1 gap-3.5"
                    : "grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-3"
                }
              >
                {data.items.map((item) => (
                  <ProductPreviewCard
                    key={item.id}
                    item={item}
                    layout={viewMode}
                  />
                ))}
              </div>

              {data.pagination.totalPages > 1 && (
                <nav
                  aria-label="Pagination"
                  className="flex items-center justify-between rounded-xl border border-[#EAE9E4] bg-white px-4 py-3"
                >
                  <button
                    type="button"
                    disabled={data.pagination.page <= 1}
                    onClick={() =>
                      onUpdateState({ page: data.pagination.page - 1 }, false)
                    }
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#E2E1DC] px-3 py-2 text-xs font-semibold text-[#171717] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </button>

                  <span className="text-xs font-semibold text-[#737373]">
                    Page {data.pagination.page} of {data.pagination.totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={data.pagination.page >= data.pagination.totalPages}
                    onClick={() =>
                      onUpdateState({ page: data.pagination.page + 1 }, false)
                    }
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#E2E1DC] px-3 py-2 text-xs font-semibold text-[#171717] disabled:opacity-40 cursor-pointer"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </nav>
              )}
            </>
          ) : (
            <EmptyState
              icon={SearchX}
              title="No matching products found"
              description="Try clearing filters or searching for pizza boxes, French fries, momos, mozzarella, or sauces."
              primaryAction={
                hasActiveFilters
                  ? {
                      label: "Clear All Filters",
                      onClick: () => {
                        setMinDraft("");
                        setMaxDraft("");
                        onResetAll();
                      },
                    }
                  : { label: "Browse All SKUs", to: "/catalog" }
              }
              secondaryAction={{ label: "Ask AI Assistant", to: "/assistant" }}
            />
          )}
        </div>
      </div>

      {/* Brands Bottom Sheet / Modal */}
      <AnimatePresence>
        {brandModalOpen && data && (
          <motion.div
            key="rais-brand-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-modal="true"
            aria-label="Filter products by brand"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#070A11]/55 sm:p-4 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setBrandModalOpen(false);
            }}
          >
            <motion.div
              initial={{ y: 36, opacity: 0.96 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#0D1322] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 shadow-2xl space-y-4"
            >
              <div className="mx-auto -mt-2 mb-1 h-1 w-10 rounded-full bg-black/15 dark:bg-white/20 sm:hidden" />
              <div className="flex items-center justify-between border-b border-[#EAE9E4] dark:border-white/10 pb-3">
                <h3 className="text-base font-extrabold text-[#171717] dark:text-white">
                  Filter by Brand ({data.facets.brands.length})
                </h3>
                <button
                  type="button"
                  aria-label="Close brand filter"
                  onClick={() => setBrandModalOpen(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#737373] hover:bg-[#F7F7F5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto pr-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateState({ brand: "" });
                    setBrandModalOpen(false);
                  }}
                  className={`rounded-lg border px-3 py-2 text-left font-bold ${
                    state.brand === ""
                      ? "border-[#070A11] bg-[#070A11] text-[#E5B842]"
                      : "border-[#EAE9E4] bg-[#F7F7F5] text-[#171717]"
                  }`}
                >
                  All Brands
                </button>
                {data.facets.brands.map((brand) => (
                  <button
                    key={brand.id}
                    type="button"
                    onClick={() => {
                      onUpdateState({
                        brand: state.brand === brand.slug ? "" : brand.slug,
                      });
                      setBrandModalOpen(false);
                    }}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left font-semibold ${
                      state.brand === brand.slug
                        ? "border-[#070A11] bg-[#FBF7EB] text-[#070A11]"
                        : "border-[#EAE9E4] bg-white text-[#171717] hover:bg-[#F7F7F5]"
                    }`}
                  >
                    <span className="truncate">{brand.name}</span>
                    <span className="ml-2 text-[11px] text-[#737373]">
                      {brand.productCount ?? 0}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Filters Smooth Slide-Over */}
      <AnimatePresence>
        {mobileFiltersOpen && (
          <motion.div
            key="rais-filter-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-modal="true"
            aria-label="Filter products"
            className="fixed inset-0 z-50 flex justify-end bg-[#070A11]/55 backdrop-blur-xs lg:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileFiltersOpen(false);
            }}
          >
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 400, damping: 36 }}
              className="h-full w-80 max-w-full overflow-y-auto bg-white dark:bg-[#0D1322] p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between border-b border-[#EAE9E4] dark:border-white/10 pb-3">
                <span className="text-base font-bold text-[#171717] dark:text-white">
                  Filter Products
                </span>
                <button
                  type="button"
                  aria-label="Close filter drawer"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#EAE9E4] text-[#737373]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderFilterExtras()}
              <div className="mt-6 flex gap-2 border-t border-[#EAE9E4] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setMinDraft("");
                    setMaxDraft("");
                    onResetAll();
                    setMobileFiltersOpen(false);
                  }}
                  className="flex-1 rounded-lg border border-[#E2E1DC] py-2 text-xs font-semibold text-[#171717]"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="flex-1 rounded-lg bg-[#070A11] py-2 text-xs font-bold text-[#E5B842]"
                >
                  Show Results
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
