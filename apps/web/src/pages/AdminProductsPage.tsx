import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Search,
  Snowflake,
  Truck,
  Upload,
  X,
} from "lucide-react";
import type { AdminProductRecord, FulfilmentType } from "@rais/shared";
import { AdminLayout } from "../components/AdminLayout";
import { useAuth } from "../context/AuthContext";
import {
  createAdminProduct,
  downloadAdminCsv,
  fetchAdminBrands,
  fetchAdminCategories,
  fetchAdminProducts,
  importAdminProductsCsv,
  quickPatchAdminProduct,
  updateAdminProduct,
  type AdminBrandItem,
  type AdminCategoryItem,
  type AdminProductUpsertInput,
} from "../lib/api";

interface QuickDraft {
  retailPrice: string;
  retailPromo: string;
  wholesalePrice: string;
  stockQty: string;
  isActive: boolean;
  isTemporarilyUnavailable: boolean;
  isBestSeller: boolean;
  isDealOfDay: boolean;
}

interface ProductFormState {
  id: string | null;
  sku: string;
  name: string;
  categoryId: string;
  brandId: string;
  fulfilmentType: FulfilmentType;
  packSize: string;
  unit: string;
  weightGrams: string;
  cartonQuantity: string;
  minOrderQty: string;
  retailPriceInr: string;
  retailPromoInr: string;
  wholesalePriceInr: string;
  wholesalePromoInr: string;
  stockQty: string;
  lowStockThreshold: string;
  shortDescription: string;
  description: string;
  specificationsJson: string;
  imageUrlsText: string;
  isFeatured: boolean;
  isBestSeller: boolean;
  isDealOfDay: boolean;
  isNewArrival: boolean;
  isActive: boolean;
  isTemporarilyUnavailable: boolean;
}

function emptyProductForm(defaultCategoryId: string): ProductFormState {
  return {
    id: null,
    sku: "",
    name: "",
    categoryId: defaultCategoryId,
    brandId: "",
    fulfilmentType: "NATIONAL_PACKAGING",
    packSize: "100 Nos",
    unit: "Bundle",
    weightGrams: "500",
    cartonQuantity: "",
    minOrderQty: "1",
    retailPriceInr: "",
    retailPromoInr: "",
    wholesalePriceInr: "",
    wholesalePromoInr: "",
    stockQty: "0",
    lowStockThreshold: "10",
    shortDescription: "",
    description: "",
    specificationsJson: "{}",
    imageUrlsText: "",
    isFeatured: false,
    isBestSeller: false,
    isDealOfDay: false,
    isNewArrival: false,
    isActive: true,
    isTemporarilyUnavailable: false,
  };
}

function toInrString(paise: number | null): string {
  if (paise === null || paise === undefined) return "";
  return String(paise / 100);
}

export function AdminProductsPage() {
  const { user, loadingAuth } = useAuth();
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const initialTag = searchParams.get("tag") ?? "all";
  const [qInput, setQInput] = useState(initialQuery);
  const [q, setQ] = useState(initialQuery);
  const [fulfilmentFilter, setFulfilmentFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState(initialTag);
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<AdminProductRecord[]>([]);
  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [brands, setBrands] = useState<AdminBrandItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, QuickDraft>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [formModal, setFormModal] = useState<ProductFormState | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);

  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [csvBusy, setCsvBusy] = useState(false);
  const [csvReport, setCsvReport] = useState<{
    importedCount: number;
    errors: string[];
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(qInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [qInput]);

  useEffect(() => {
    if (!formModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFormModal(null);
      }
    };
    const onCloseOverlay = (event: Event) => {
      event.preventDefault();
      setFormModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("rais:close-overlay", onCloseOverlay);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("rais:close-overlay", onCloseOverlay);
    };
  }, [formModal]);

  const loadData = useCallback(async () => {
    if (!user || user.role !== "ADMIN") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [prodRes, catRes, brandRes] = await Promise.all([
        fetchAdminProducts({
          q: q.trim() || undefined,
          fulfilment: fulfilmentFilter,
          status: statusFilter,
          tag: tagFilter,
        }),
        fetchAdminCategories(),
        fetchAdminBrands(),
      ]);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
      setBrands(brandRes.brands);

      const nextDrafts: Record<string, QuickDraft> = {};
      for (const p of prodRes.products) {
        nextDrafts[p.id] = {
          retailPrice: toInrString(p.retailPricePaise),
          retailPromo: toInrString(p.retailPromoPaise),
          wholesalePrice: toInrString(p.wholesalePricePaise),
          stockQty: String(p.stockQty),
          isActive: p.isActive,
          isTemporarilyUnavailable: p.isTemporarilyUnavailable,
          isBestSeller: p.isBestSeller,
          isDealOfDay: Boolean(p.isDealOfDay),
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load catalog",
      });
    } finally {
      setLoading(false);
    }
  }, [user, q, fulfilmentFilter, statusFilter, tagFilter]);

  useEffect(() => {
    if (!loadingAuth) {
      void loadData();
    }
  }, [loadingAuth, loadData]);

  const updateDraft = (id: string, patch: Partial<QuickDraft>) => {
    setDrafts((prev) => {
      const existing = prev[id];
      if (!existing) return prev;
      return { ...prev, [id]: { ...existing, ...patch } };
    });
  };

  const handleQuickSave = async (product: AdminProductRecord) => {
    const draft = drafts[product.id];
    if (!draft) return;
    setSavingId(product.id);
    setBanner(null);
    try {
      const retailVal =
        draft.retailPrice.trim() === ""
          ? null
          : Number.parseFloat(draft.retailPrice);
      const promoVal =
        draft.retailPromo.trim() === ""
          ? null
          : Number.parseFloat(draft.retailPromo);
      const wholesaleVal =
        draft.wholesalePrice.trim() === ""
          ? null
          : Number.parseFloat(draft.wholesalePrice);
      const stockVal = Number.parseInt(draft.stockQty || "0", 10);

      if (
        (retailVal !== null && (Number.isNaN(retailVal) || retailVal < 0)) ||
        (promoVal !== null && (Number.isNaN(promoVal) || promoVal < 0)) ||
        (wholesaleVal !== null &&
          (Number.isNaN(wholesaleVal) || wholesaleVal < 0)) ||
        Number.isNaN(stockVal) ||
        stockVal < 0
      ) {
        throw new Error("Enter valid non-negative numeric prices and stock.");
      }

      if (
        promoVal !== null &&
        promoVal > 0 &&
        retailVal !== null &&
        promoVal >= retailVal
      ) {
        throw new Error("Deal / promo price must be lower than Retail price.");
      }

      await quickPatchAdminProduct(product.id, {
        retailPriceInr: retailVal,
        retailPromoInr: promoVal,
        wholesalePriceInr: wholesaleVal,
        stockQty: stockVal,
        isActive: draft.isActive,
        isTemporarilyUnavailable: draft.isTemporarilyUnavailable,
        isBestSeller: draft.isBestSeller,
        isDealOfDay: draft.isDealOfDay,
      });

      setBanner({
        type: "ok",
        text: `Updated pricing, stock & availability for ${product.sku}.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Quick update failed",
      });
    } finally {
      setSavingId(null);
    }
  };

  const openEditModal = (product: AdminProductRecord) => {
    setFormModal({
      id: product.id,
      sku: product.sku,
      name: product.name,
      categoryId: product.categoryId,
      brandId: product.brandId ?? "",
      fulfilmentType: product.fulfilmentType,
      packSize: product.packSize,
      unit: product.unit,
      weightGrams: String(product.weightGrams),
      cartonQuantity: product.cartonQuantity ? String(product.cartonQuantity) : "",
      minOrderQty: String(product.minOrderQty),
      retailPriceInr: toInrString(product.retailPricePaise),
      retailPromoInr: toInrString(product.retailPromoPaise),
      wholesalePriceInr: toInrString(product.wholesalePricePaise),
      wholesalePromoInr: toInrString(product.wholesalePromoPaise),
      stockQty: String(product.stockQty),
      lowStockThreshold: String(product.lowStockThreshold),
      shortDescription: product.shortDescription,
      description: product.description,
      specificationsJson: product.specificationsJson || "{}",
      imageUrlsText: product.images.map((img) => img.imageUrl).join("\n"),
      isFeatured: product.isFeatured,
      isBestSeller: product.isBestSeller,
      isDealOfDay: Boolean(product.isDealOfDay),
      isNewArrival: product.isNewArrival,
      isActive: product.isActive,
      isTemporarilyUnavailable: product.isTemporarilyUnavailable,
    });
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formModal) return;
    if (!formModal.sku.trim() || !formModal.name.trim()) {
      setModalError("SKU and product name are required.");
      return;
    }
    setSavingForm(true);
    setModalError(null);
    setBanner(null);

    const parseOptNum = (raw: string): number | null => {
      if (raw.trim() === "") return null;
      const n = Number.parseFloat(raw);
      return Number.isNaN(n) ? null : n;
    };

    try {
      const payload: AdminProductUpsertInput = {
        sku: formModal.sku.trim(),
        name: formModal.name.trim(),
        categoryId: formModal.categoryId,
        brandId: formModal.brandId || null,
        fulfilmentType: formModal.fulfilmentType,
        packSize: formModal.packSize.trim(),
        unit: formModal.unit.trim(),
        weightGrams: Math.max(1, Number.parseInt(formModal.weightGrams, 10) || 500),
        cartonQuantity: formModal.cartonQuantity
          ? Number.parseInt(formModal.cartonQuantity, 10)
          : null,
        minOrderQty: Math.max(1, Number.parseInt(formModal.minOrderQty, 10) || 1),
        retailPriceInr: parseOptNum(formModal.retailPriceInr),
        retailPromoInr: parseOptNum(formModal.retailPromoInr),
        wholesalePriceInr: parseOptNum(formModal.wholesalePriceInr),
        wholesalePromoInr: parseOptNum(formModal.wholesalePromoInr),
        stockQty: Math.max(0, Number.parseInt(formModal.stockQty || "0", 10)),
        lowStockThreshold: Math.max(
          0,
          Number.parseInt(formModal.lowStockThreshold || "10", 10),
        ),
        shortDescription: formModal.shortDescription,
        description: formModal.description,
        specificationsJson: formModal.specificationsJson || "{}",
        imageUrls: formModal.imageUrlsText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
        isFeatured: formModal.isFeatured,
        isBestSeller: formModal.isBestSeller,
        isDealOfDay: formModal.isDealOfDay,
        isNewArrival: formModal.isNewArrival,
        isActive: formModal.isActive,
        isTemporarilyUnavailable: formModal.isTemporarilyUnavailable,
      };

      if (formModal.id) {
        await updateAdminProduct(formModal.id, payload);
        setBanner({ type: "ok", text: `Saved product ${payload.sku}.` });
      } else {
        await createAdminProduct(payload);
        setBanner({ type: "ok", text: `Created product ${payload.sku}.` });
      }
      setFormModal(null);
      await loadData();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to save product";
      setModalError(msg);
      setBanner({ type: "err", text: msg });
    } finally {
      setSavingForm(false);
    }
  };

  const handleImportCsv = async () => {
    if (!csvText.trim()) return;
    setCsvBusy(true);
    setBanner(null);
    setCsvReport(null);
    try {
      const res = await importAdminProductsCsv(csvText);
      setCsvReport(res);
      setBanner({
        type: "ok",
        text: `Imported/updated ${res.importedCount} product row(s).`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "CSV import failed",
      });
    } finally {
      setCsvBusy(false);
    }
  };

  const handleCsvFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result ?? ""));
    };
    reader.readAsText(file);
  };

  return (
    <AdminLayout
      title="Products, Pricing & Inventory"
      subtitle="Rates, stock, cold-chain pause & CSV"
      actions={
        <>
          <button
            type="button"
            onClick={() =>
              void downloadAdminCsv(
                "/api/v1/admin/products/export.csv",
                "rais-products-export.csv",
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#070A11] shadow-2xs hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setCsvOpen((v) => !v);
              setCsvReport(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#070A11] shadow-2xs hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-[#C59824] dark:text-[#E5B842]" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setFormModal(emptyProductForm(categories[0]?.id ?? ""));
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#E5B842] px-3.5 py-2 text-xs font-bold text-[#070A11] hover:bg-[#d6a932]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </button>
        </>
      }
    >
      {banner && (
        <div
          className={`mb-4 rounded-2xl border px-4 py-3 text-sm ${
            banner.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* CSV Bulk Import Panel */}
      {csvOpen && (
        <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-2.5 min-w-0">
              <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-[#C59824]" />
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-[#070A11]">
                  CSV Bulk Product Import
                </h2>
                <p className="text-xs text-slate-500">
                  Required headers: <code>sku,name,category_slug,fulfilment_type</code>. Optional: <code>brand_slug,pack_size,unit,weight_grams,min_order_qty,retail_price_inr,wholesale_price_inr,stock_qty,is_active,is_temporarily_unavailable</code>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCsvOpen(false)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close CSV panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              Choose CSV File
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => handleCsvFileUpload(e.target.files?.[0])}
              />
            </label>
            <button
              type="button"
              onClick={() =>
                setCsvText(
                  "sku,name,category_slug,brand_slug,fulfilment_type,pack_size,unit,weight_grams,min_order_qty,retail_price_inr,wholesale_price_inr,stock_qty,is_active,is_temporarily_unavailable\n",
                )
              }
              className="text-xs font-semibold text-[#C59824] hover:underline"
            >
              Insert CSV Header Row
            </button>
          </div>

          <textarea
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            rows={5}
            placeholder="Paste CSV lines here..."
            className="w-full rounded-2xl border border-slate-300 p-3 font-mono text-xs text-slate-800 focus:border-[#070A11] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={csvBusy || !csvText.trim()}
              onClick={() => void handleImportCsv()}
              className="rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] disabled:opacity-50"
            >
              {csvBusy ? "Importing..." : "Run CSV Import"}
            </button>
            {csvReport && (
              <p className="text-xs font-semibold text-slate-700">
                Imported {csvReport.importedCount} row(s)
                {csvReport.errors.length > 0
                  ? ` · ${csvReport.errors.length} error(s)`
                  : ""}
              </p>
            )}
          </div>

          {csvReport && csvReport.errors.length > 0 && (
            <ul className="max-h-32 overflow-y-auto rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
              {csvReport.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Search & Filters */}
      <section className="mb-4 flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder="Filter by SKU, product name, or category..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-[#070A11] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by fulfilment type"
            value={fulfilmentFilter}
            onChange={(e) => setFulfilmentFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Fulfilment Types</option>
            <option value="NATIONAL_PACKAGING">Packaging (Pan-India)</option>
            <option value="LOCAL_FROZEN">Frozen Food (50 km)</option>
          </select>
          <select
            aria-label="Filter by active status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive / Archived</option>
          </select>
          <select
            aria-label="Filter by homepage spotlight"
            value={tagFilter}
            onChange={(e) => {
              setTagFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Collections</option>
            <option value="deal_of_day">Deal of the Day</option>
            <option value="best_seller">Best Sellers</option>
            <option value="featured">Featured</option>
          </select>
        </div>
      </section>

      {/* Catalog Table */}
      {(() => {
        const PAGE_SIZE = 25;
        const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
        const safePage = Math.min(page, totalPages);
        const startIdx = (safePage - 1) * PAGE_SIZE;
        const pagedProducts = products.slice(startIdx, startIdx + PAGE_SIZE);
        return (
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3 text-xs font-semibold text-slate-500">
          <span>
            Showing {products.length === 0 ? 0 : startIdx + 1}–
            {Math.min(startIdx + PAGE_SIZE, products.length)} of{" "}
            {products.length} product(s) · Inline changes require clicking{" "}
            <strong className="text-[#070A11]">Save</strong> on that row.
          </span>
          {totalPages > 1 && (
            <span>
              Page {safePage} of {totalPages}
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No products matched the selected filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Product & SKU</th>
                  <th className="px-3 py-3">Fulfilment</th>
                  <th className="px-3 py-3">Retail / Deal (₹)</th>
                  <th className="px-3 py-3">Wholesale (₹)</th>
                  <th className="px-3 py-3">Stock</th>
                  <th className="px-3 py-3">Availability &amp; Home</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedProducts.map((p) => {
                  const d = drafts[p.id] ?? {
                    retailPrice: toInrString(p.retailPricePaise),
                    retailPromo: toInrString(p.retailPromoPaise),
                    wholesalePrice: toInrString(p.wholesalePricePaise),
                    stockQty: String(p.stockQty),
                    isActive: p.isActive,
                    isTemporarilyUnavailable: p.isTemporarilyUnavailable,
                    isBestSeller: p.isBestSeller,
                    isDealOfDay: Boolean(p.isDealOfDay),
                  };
                  const busy = savingId === p.id;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="max-w-xs px-4 py-3">
                        <div className="flex items-start gap-2.5">
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                            {p.images[0]?.imageUrl ? (
                              <img
                                src={p.images[0].imageUrl}
                                alt={p.name}
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#070A11]">
                              {p.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              <span className="font-mono font-semibold text-slate-700">
                                {p.sku}
                              </span>{" "}
                              · {p.categoryName}
                              {p.isSamplePlaceholder && (
                                <span className="ml-1.5 inline-block whitespace-nowrap rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-800">
                                  Sample
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        {p.fulfilmentType === "LOCAL_FROZEN" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
                            <Snowflake className="h-3 w-3" />
                            Frozen 50 km
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                            <Truck className="h-3 w-3" />
                            Packaging
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3">
                        <div className="space-y-1">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            aria-label={`Retail INR price for ${p.sku}`}
                            value={d.retailPrice}
                            onChange={(e) =>
                              updateDraft(p.id, { retailPrice: e.target.value })
                            }
                            placeholder="Retail ₹"
                            className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-[#070A11]"
                          />
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            aria-label={`Deal promo INR price for ${p.sku}`}
                            value={d.retailPromo}
                            onChange={(e) =>
                              updateDraft(p.id, { retailPromo: e.target.value })
                            }
                            placeholder="Deal ₹"
                            className="w-24 rounded-lg border border-amber-300 bg-amber-50/50 px-2 py-1 text-[11px] font-semibold text-amber-950"
                          />
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          aria-label={`Wholesale INR price for ${p.sku}`}
                          value={d.wholesalePrice}
                          onChange={(e) =>
                            updateDraft(p.id, { wholesalePrice: e.target.value })
                          }
                          placeholder="—"
                          className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-semibold text-[#070A11]"
                        />
                      </td>

                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          aria-label={`Stock quantity for ${p.sku}`}
                          value={d.stockQty}
                          onChange={(e) =>
                            updateDraft(p.id, { stockQty: e.target.value })
                          }
                          className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-semibold text-[#070A11]"
                        />
                      </td>

                      <td className="px-3 py-3">
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1 whitespace-nowrap">
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                            <input
                              type="checkbox"
                              checked={d.isActive}
                              onChange={(e) =>
                                updateDraft(p.id, {
                                  isActive: e.target.checked,
                                })
                              }
                            />
                            Active
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sky-900">
                            <input
                              type="checkbox"
                              checked={d.isBestSeller}
                              onChange={(e) =>
                                updateDraft(p.id, {
                                  isBestSeller: e.target.checked,
                                })
                              }
                            />
                            Best Seller
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-800">
                            <input
                              type="checkbox"
                              checked={d.isTemporarilyUnavailable}
                              onChange={(e) =>
                                updateDraft(p.id, {
                                  isTemporarilyUnavailable: e.target.checked,
                                })
                              }
                            />
                            Temp Pause
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#9A7110]">
                            <input
                              type="checkbox"
                              checked={d.isDealOfDay}
                              onChange={(e) =>
                                updateDraft(p.id, {
                                  isDealOfDay: e.target.checked,
                                })
                              }
                            />
                            Deal of Day
                          </label>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQuickSave(p)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#070A11] px-2.5 py-1.5 text-[11px] font-bold text-[#E5B842] hover:bg-slate-900 disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" />
                            {busy ? "..." : "Save"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>
            <span className="font-semibold text-slate-500">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>
        );
      })()}

      {/* Add / Edit Full Product Modal */}
      {formModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={formModal.id ? `Edit SKU ${formModal.sku}` : "Create New Product"}
          onClick={(e) => {
            if (e.target === e.currentTarget) setFormModal(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-extrabold text-[#070A11]">
                {formModal.id ? `Edit SKU: ${formModal.sku}` : "Create New Product"}
              </h2>
              <button
                type="button"
                aria-label="Close product form"
                onClick={() => setFormModal(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveForm} className="mt-4 space-y-4 text-sm">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">SKU *</span>
                  <input
                    required
                    value={formModal.sku}
                    onChange={(e) =>
                      setFormModal({ ...formModal, sku: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">
                    Fulfilment Group *
                  </span>
                  <select
                    value={formModal.fulfilmentType}
                    onChange={(e) =>
                      setFormModal({
                        ...formModal,
                        fulfilmentType: e.target.value as FulfilmentType,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="NATIONAL_PACKAGING">
                      Nationwide Packaging (Pan-India)
                    </option>
                    <option value="LOCAL_FROZEN">
                      Local Frozen (Rayachoty 50 km)
                    </option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-bold text-slate-600">
                  Product Name *
                </span>
                <input
                  required
                  value={formModal.name}
                  onChange={(e) =>
                    setFormModal({ ...formModal, name: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">
                    Category *
                  </span>
                  <select
                    required
                    value={formModal.categoryId}
                    onChange={(e) =>
                      setFormModal({ ...formModal, categoryId: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">Brand</span>
                  <select
                    value={formModal.brandId}
                    onChange={(e) =>
                      setFormModal({ ...formModal, brandId: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">No Brand / Unbranded</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">
                    Pack Size *
                  </span>
                  <input
                    required
                    value={formModal.packSize}
                    onChange={(e) =>
                      setFormModal({ ...formModal, packSize: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">Unit *</span>
                  <input
                    required
                    value={formModal.unit}
                    onChange={(e) =>
                      setFormModal({ ...formModal, unit: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">
                    Weight (g) *
                  </span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formModal.weightGrams}
                    onChange={(e) =>
                      setFormModal({ ...formModal, weightGrams: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">
                    Min Qty
                  </span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formModal.minOrderQty}
                    onChange={(e) =>
                      setFormModal({ ...formModal, minOrderQty: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">
                    Retail (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formModal.retailPriceInr}
                    onChange={(e) =>
                      setFormModal({
                        ...formModal,
                        retailPriceInr: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">
                    Retail Promo (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formModal.retailPromoInr}
                    onChange={(e) =>
                      setFormModal({
                        ...formModal,
                        retailPromoInr: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">
                    Wholesale (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formModal.wholesalePriceInr}
                    onChange={(e) =>
                      setFormModal({
                        ...formModal,
                        wholesalePriceInr: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">
                    Stock Qty
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={formModal.stockQty}
                    onChange={(e) =>
                      setFormModal({ ...formModal, stockQty: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-bold text-slate-600">
                  Product Image URLs (one URL or /assets/ path per line; first is primary)
                </span>
                <textarea
                  rows={3}
                  value={formModal.imageUrlsText}
                  onChange={(e) =>
                    setFormModal({ ...formModal, imageUrlsText: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 font-mono text-xs"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-slate-600">
                  Description
                </span>
                <textarea
                  rows={2}
                  value={formModal.description}
                  onChange={(e) =>
                    setFormModal({ ...formModal, description: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-sm"
                />
              </label>

              <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-slate-700">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={formModal.isActive}
                    onChange={(e) =>
                      setFormModal({ ...formModal, isActive: e.target.checked })
                    }
                  />
                  Active in Catalog
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={formModal.isTemporarilyUnavailable}
                    onChange={(e) =>
                      setFormModal({
                        ...formModal,
                        isTemporarilyUnavailable: e.target.checked,
                      })
                    }
                  />
                  Temporarily Unavailable
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={formModal.isFeatured}
                    onChange={(e) =>
                      setFormModal({ ...formModal, isFeatured: e.target.checked })
                    }
                  />
                  Featured
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={formModal.isBestSeller}
                    onChange={(e) =>
                      setFormModal({
                        ...formModal,
                        isBestSeller: e.target.checked,
                      })
                    }
                  />
                  Best Seller
                </label>
                <label className="inline-flex items-center gap-1.5 font-bold text-amber-900">
                  <input
                    type="checkbox"
                    checked={formModal.isDealOfDay}
                    onChange={(e) =>
                      setFormModal({
                        ...formModal,
                        isDealOfDay: e.target.checked,
                      })
                    }
                  />
                  Deal of the Day
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={formModal.isNewArrival}
                    onChange={(e) =>
                      setFormModal({
                        ...formModal,
                        isNewArrival: e.target.checked,
                      })
                    }
                  />
                  New Arrival
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setFormModal(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="rounded-xl bg-[#070A11] px-5 py-2 text-xs font-bold text-[#E5B842] disabled:opacity-50"
                >
                  {savingForm ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
