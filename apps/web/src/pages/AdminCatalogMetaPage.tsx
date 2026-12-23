import { useCallback, useEffect, useState } from "react";
import { Edit3, FolderTree, Megaphone, Plus, Star, Tag } from "lucide-react";
import { formatFulfilmentType, type PromotionCampaign } from "@rais/shared";
import { AdminLayout } from "../components/AdminLayout";
import { useAuth } from "../context/AuthContext";
import {
  createAdminPromotion,
  fetchAdminBrands,
  fetchAdminCategories,
  fetchAdminPromotions,
  saveAdminBrand,
  saveAdminCategory,
  toggleAdminPromotion,
  type AdminBrandItem,
  type AdminCategoryItem,
} from "../lib/api";

export function AdminCatalogMetaPage() {
  const { user, loadingAuth } = useAuth();
  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [brands, setBrands] = useState<AdminBrandItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Category form state
  const [catId, setCatId] = useState("");
  const [catName, setCatName] = useState("");
  const [catFulfilment, setCatFulfilment] = useState<
    "NATIONAL_PACKAGING" | "LOCAL_FROZEN" | "MIXED"
  >("NATIONAL_PACKAGING");
  const [catDesc, setCatDesc] = useState("");
  const [catSortOrder, setCatSortOrder] = useState("0");
  const [catActive, setCatActive] = useState(true);
  const [savingCat, setSavingCat] = useState(false);

  // Brand form state
  const [brandId, setBrandId] = useState("");
  const [brandName, setBrandName] = useState("");
  const [brandDesc, setBrandDesc] = useState("");
  const [brandFeatured, setBrandFeatured] = useState(false);
  const [brandActive, setBrandActive] = useState(true);
  const [savingBrand, setSavingBrand] = useState(false);

  // Promotions state
  const [promotions, setPromotions] = useState<PromotionCampaign[]>([]);
  const [promoTitle, setPromoTitle] = useState("");
  const [promoSubtitle, setPromoSubtitle] = useState("");
  const [promoBadge, setPromoBadge] = useState("BULK DEAL");
  const [promoTarget, setPromoTarget] = useState("/catalog?tag=offers");
  const [promoScope, setPromoScope] = useState<
    "ALL" | "NATIONAL_PACKAGING" | "LOCAL_FROZEN"
  >("ALL");
  const [savingPromo, setSavingPromo] = useState(false);

  const loadData = useCallback(async () => {
    if (!user || user.role !== "ADMIN") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [cRes, bRes, pRes] = await Promise.all([
        fetchAdminCategories(),
        fetchAdminBrands(),
        fetchAdminPromotions(),
      ]);
      setCategories(cRes.categories);
      setBrands(bRes.brands);
      setPromotions(pRes.items);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load metadata",
      });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!loadingAuth) {
      void loadData();
    }
  }, [loadingAuth, loadData]);

  const resetCategoryForm = () => {
    setCatId("");
    setCatName("");
    setCatFulfilment("NATIONAL_PACKAGING");
    setCatDesc("");
    setCatSortOrder("0");
    setCatActive(true);
  };

  const resetBrandForm = () => {
    setBrandId("");
    setBrandName("");
    setBrandDesc("");
    setBrandFeatured(false);
    setBrandActive(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCat(true);
    setBanner(null);
    try {
      await saveAdminCategory({
        id: catId || undefined,
        name: catName.trim(),
        fulfilmentType: catFulfilment,
        description: catDesc.trim(),
        sortOrder: Number.parseInt(catSortOrder || "0", 10) || 0,
        isActive: catActive,
      });
      setBanner({ type: "ok", text: `Saved category "${catName.trim()}".` });
      resetCategoryForm();
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save category",
      });
    } finally {
      setSavingCat(false);
    }
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBrand(true);
    setBanner(null);
    try {
      await saveAdminBrand({
        id: brandId || undefined,
        name: brandName.trim(),
        description: brandDesc.trim() || undefined,
        isFeatured: brandFeatured,
        isActive: brandActive,
      });
      setBanner({ type: "ok", text: `Saved brand "${brandName.trim()}".` });
      resetBrandForm();
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save brand",
      });
    } finally {
      setSavingBrand(false);
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPromo(true);
    setBanner(null);
    try {
      await createAdminPromotion({
        title: promoTitle.trim(),
        subtitle: promoSubtitle.trim(),
        badgeText: promoBadge.trim() || "OFFER",
        targetUrl: promoTarget.trim() || "/catalog?tag=offers",
        fulfilmentScope: promoScope,
      });
      setPromoTitle("");
      setPromoSubtitle("");
      setBanner({ type: "ok", text: "Editorial promotion created." });
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to create campaign",
      });
    } finally {
      setSavingPromo(false);
    }
  };

  const handleTogglePromo = async (id: string) => {
    try {
      await toggleAdminPromotion(id);
      await loadData();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Toggle failed",
      });
    }
  };

  return (
    <AdminLayout
      title="Categories & Brands"
      subtitle="Organize RAIS product taxonomy, fulfilment groupings, homepage featured brands, and display sort ordering."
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

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Categories Panel */}
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <FolderTree className="h-5 w-5 text-[#C59824]" />
              <div>
                <h2 className="text-base font-extrabold text-[#070A11]">
                  Categories ({categories.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Packaging vs 50 km Cold-Chain groups
                </p>
              </div>
            </div>
            {catId && (
              <button
                type="button"
                onClick={resetCategoryForm}
                className="text-xs font-semibold text-slate-500 hover:text-[#070A11]"
              >
                New Category
              </button>
            )}
          </div>

          <form
            onSubmit={handleSaveCategory}
            className="space-y-3 rounded-2xl bg-slate-50 p-4 text-xs"
          >
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="font-semibold text-slate-700">
                Category Name *
                <input
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Paper Napkins"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="font-semibold text-slate-700">
                Fulfilment Group
                <select
                  value={catFulfilment}
                  onChange={(e) =>
                    setCatFulfilment(
                      e.target.value as
                        | "NATIONAL_PACKAGING"
                        | "LOCAL_FROZEN"
                        | "MIXED",
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="NATIONAL_PACKAGING">
                    Nationwide Packaging (Pan-India)
                  </option>
                  <option value="LOCAL_FROZEN">
                    Local Frozen (50 km Rayachoty)
                  </option>
                  <option value="MIXED">Mixed Packaging &amp; Frozen</option>
                </select>
              </label>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <label className="font-semibold text-slate-700 sm:col-span-2">
                Description
                <input
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description..."
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="font-semibold text-slate-700">
                Sort Order
                <input
                  type="number"
                  value={catSortOrder}
                  onChange={(e) => setCatSortOrder(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={catActive}
                  onChange={(e) => setCatActive(e.target.checked)}
                />
                Active
              </label>
              <button
                type="submit"
                disabled={savingCat}
                className="inline-flex items-center gap-1 rounded-xl bg-[#070A11] px-4 py-2 font-bold text-[#E5B842] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {savingCat
                  ? "Saving..."
                  : catId
                    ? "Update Category"
                    : "Create Category"}
              </button>
            </div>
          </form>

          {loading ? (
            <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto text-xs">
              {categories.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <p className="font-bold text-[#070A11]">
                      {c.name}{" "}
                      {!c.isActive && (
                        <span className="ml-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700">
                          Inactive
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatFulfilmentType(c.fulfilmentType)} · {c.productCount}{" "}
                      SKU(s) · Order {c.sortOrder}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCatId(c.id);
                      setCatName(c.name);
                      setCatFulfilment(c.fulfilmentType);
                      setCatDesc(c.description);
                      setCatSortOrder(String(c.sortOrder));
                      setCatActive(c.isActive);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Brands Panel */}
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Tag className="h-5 w-5 text-[#38BDF8]" />
              <div>
                <h2 className="text-base font-extrabold text-[#070A11]">
                  Brands ({brands.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Manage supplier brands & featured storefront visibility
                </p>
              </div>
            </div>
            {brandId && (
              <button
                type="button"
                onClick={resetBrandForm}
                className="text-xs font-semibold text-slate-500 hover:text-[#070A11]"
              >
                New Brand
              </button>
            )}
          </div>

          <form
            onSubmit={handleSaveBrand}
            className="space-y-3 rounded-2xl bg-slate-50 p-4 text-xs"
          >
            <label className="block font-semibold text-slate-700">
              Brand Name *
              <input
                required
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="e.g. McCain Foods"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </label>
            <label className="block font-semibold text-slate-700">
              Description (Optional)
              <input
                value={brandDesc}
                onChange={(e) => setBrandDesc(e.target.value)}
                placeholder="Supplier brand summary..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={brandFeatured}
                    onChange={(e) => setBrandFeatured(e.target.checked)}
                  />
                  Featured on Home
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={brandActive}
                    onChange={(e) => setBrandActive(e.target.checked)}
                  />
                  Active
                </label>
              </div>
              <button
                type="submit"
                disabled={savingBrand}
                className="inline-flex items-center gap-1 rounded-xl bg-[#070A11] px-4 py-2 font-bold text-[#E5B842] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {savingBrand
                  ? "Saving..."
                  : brandId
                    ? "Update Brand"
                    : "Create Brand"}
              </button>
            </div>
          </form>

          {loading ? (
            <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto text-xs">
              {brands.map((b) => (
                <li
                  key={b.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <p className="inline-flex items-center gap-1.5 font-bold text-[#070A11]">
                      {b.name}
                      {b.isFeatured && (
                        <Star className="h-3.5 w-3.5 fill-[#E5B842] text-[#C59824]" />
                      )}
                      {!b.isActive && (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700">
                          Inactive
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {b.productCount} product(s)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBrandId(b.id);
                      setBrandName(b.name);
                      setBrandDesc(b.description ?? "");
                      setBrandFeatured(b.isFeatured);
                      setBrandActive(b.isActive);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Editorial Campaigns & Promotions Manager */}
      <section className="mt-6 space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Megaphone className="h-5 w-5 text-[#C59824]" />
          <div>
            <h2 className="text-base font-extrabold text-[#070A11]">
              Editorial Campaigns &amp; Storefront Promotions ({promotions.length})
            </h2>
            <p className="text-xs text-slate-500">
              Publish homepage campaign cards with validity dates and fulfilment scope
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreatePromo}
          className="grid gap-3 rounded-2xl bg-slate-50 p-4 text-xs sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            required
            value={promoTitle}
            onChange={(e) => setPromoTitle(e.target.value)}
            placeholder="Campaign headline..."
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 lg:col-span-2"
          />
          <input
            required
            value={promoSubtitle}
            onChange={(e) => setPromoSubtitle(e.target.value)}
            placeholder="Offer summary..."
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 lg:col-span-2"
          />
          <div className="flex gap-2">
            <select
              aria-label="Campaign scope"
              value={promoScope}
              onChange={(e) =>
                setPromoScope(
                  e.target.value as "ALL" | "NATIONAL_PACKAGING" | "LOCAL_FROZEN",
                )
              }
              className="flex-1 rounded-xl border border-slate-300 bg-white px-2 py-2"
            >
              <option value="ALL">All Zones</option>
              <option value="NATIONAL_PACKAGING">Packaging</option>
              <option value="LOCAL_FROZEN">50 km Frozen</option>
            </select>
            <button
              type="submit"
              disabled={savingPromo}
              className="rounded-xl bg-[#070A11] px-4 py-2 font-bold text-[#E5B842] disabled:opacity-50"
            >
              {savingPromo ? "..." : "Publish"}
            </button>
          </div>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {promotions.map((p) => (
            <div
              key={p.id}
              className="flex items-start justify-between gap-2 rounded-2xl border border-slate-200 p-3.5"
            >
              <div className="space-y-1">
                <span className="rounded bg-[#070A11] px-2 py-0.5 text-[10px] font-bold text-[#E5B842]">
                  {p.badgeText}
                </span>
                <div className="font-bold text-[#070A11]">{p.title}</div>
                <div className="text-[11px] text-slate-500">{p.subtitle}</div>
              </div>
              <button
                type="button"
                onClick={() => void handleTogglePromo(p.id)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  p.isActive
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {p.isActive ? "Active" : "Paused"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </AdminLayout>
  );
}
