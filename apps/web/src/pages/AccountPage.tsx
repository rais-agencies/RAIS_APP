import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import {
  formatDedupedAddressLine,
  formatWholesaleStatus,
  LANGUAGE_LABELS,
  type CatalogPreviewItem,
  type PreferredLanguage,
} from "@rais/shared";
import { EmptyState } from "../components/EmptyState";
import { ProductPreviewCard } from "../components/ProductPreviewCard";
import { AccountPageSkeleton } from "../components/Skeletons";
import { useAuth } from "../context/AuthContext";
import { useThemeLanguage } from "../context/ThemeLanguageContext";
import {
  addCustomerAddress,
  deleteCustomerAddress,
  fetchMyWishlistProducts,
  setDefaultCustomerAddress,
  submitAccountDeletionRequest,
  updateMyProfile,
} from "../lib/api";

export function AccountPage() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const {
    user,
    wholesaleApplication,
    addresses,
    wishlistIds,
    loadingAuth,
    logout,
    refreshAccount,
  } = useAuth();

  const { theme, setTheme, setLanguage } = useThemeLanguage();

  const [fullName, setFullName] = useState("");
  const [preferredLanguage, setPreferredLanguage] =
    useState<PreferredLanguage>("en");
  const [notifOrders, setNotifOrders] = useState(true);
  const [notifOffers, setNotifOffers] = useState(true);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState("Shop / Home");
  const [addrRecipient, setAddrRecipient] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrCity, setAddrCity] = useState("Rayachoty");
  const [addrDistrict, setAddrDistrict] = useState("Annamayya");
  const [addrState, setAddrState] = useState("Andhra Pradesh");
  const [addrPincode, setAddrPincode] = useState("516269");
  const [addrError, setAddrError] = useState<string | null>(null);

  const [wishlistItems, setWishlistItems] = useState<CatalogPreviewItem[]>([]);
  const [deletionReason, setDeletionReason] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [showAddresses, setShowAddresses] = useState(true);

  useEffect(() => {
    if (!loadingAuth && !user) {
      navigate("/login?next=/account");
    }
  }, [loadingAuth, user, navigate]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPreferredLanguage(user.preferredLanguage);
      setAddrRecipient(user.fullName);
      setAddrPhone(user.phone ?? "");
    }
  }, [user]);

  useEffect(() => {
    if (!user || wishlistIds.length === 0) {
      setWishlistItems([]);
      return;
    }
    setWishlistItems((prev) =>
      prev.length > 0 ? prev.filter((item) => wishlistIds.includes(item.id)) : prev,
    );
    const controller = new AbortController();
    fetchMyWishlistProducts()
      .then((res) => {
        if (!controller.signal.aborted) {
          setWishlistItems(res.items);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [user, wishlistIds]);

  useEffect(() => {
    if (!loadingAuth && user && hash === "#wishlist") {
      requestAnimationFrame(() => {
        document
          .getElementById("wishlist")
          ?.scrollIntoView({ behavior: "smooth" });
      });
    }
  }, [loadingAuth, user, hash, wishlistItems.length]);

  if (loadingAuth || !user) {
    return <AccountPageSkeleton />;
  }

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      await updateMyProfile({
        fullName,
        preferredLanguage,
        themeMode: theme,
        notifOrders,
        notifOffers,
      });
      setLanguage(preferredLanguage);
      await refreshAccount();
      setProfileMsg("Profile & display preferences saved.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: FormEvent) => {
    e.preventDefault();
    setAddrError(null);
    try {
      await addCustomerAddress({
        label: addrLabel,
        recipientName: addrRecipient,
        phone: addrPhone,
        line1: addrLine1,
        city: addrCity,
        district: addrDistrict,
        state: addrState,
        pincode: addrPincode,
        isDefault: addresses.length === 0,
      });
      setAddrLine1("");
      setShowAddrForm(false);
      await refreshAccount();
    } catch (err) {
      setAddrError(
        err instanceof Error ? err.message : "Could not save address",
      );
    }
  };

  const handleDeleteAccount = async () => {
    await submitAccountDeletionRequest(deletionReason);
    await logout();
    navigate("/");
  };

  return (
    <div className="mx-auto max-w-5xl px-3.5 sm:px-6 pt-3 sm:pt-6 space-y-4">
      {/* Compact Account Identity Bar */}
      <div className="rounded-2xl border border-black/8 bg-white p-4 sm:p-5 text-[#171717] shadow-2xs dark:border-white/10 dark:bg-[#111827] dark:text-white flex items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF7EB] px-2.5 py-0.5 text-[10.5px] font-bold text-[#8F6B13] dark:bg-[#E5B842]/15 dark:text-[#E5B842]">
            <User className="h-3 w-3" />
            {user.wholesaleApproved
              ? "Wholesale Partner"
              : user.role === "ADMIN"
                ? "Administrator"
                : "Customer"}
          </span>
          <h1 className="font-display text-lg sm:text-2xl font-extrabold truncate">{user.fullName}</h1>
          <p className="text-xs text-[#737373] dark:text-slate-400 truncate">
            {[user.phone, user.email].filter(Boolean).join(" · ")}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {user.role === "ADMIN" && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5B842] px-3 py-2 text-xs font-extrabold text-[#070A11] keep-dark-ink"
            >
              <Shield className="h-3.5 w-3.5 keep-dark-ink" />
              <span>Admin</span>
            </Link>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate("/");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#171717] dark:border-white/15 dark:bg-white/10 dark:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Quick Action Hub Row */}
      <div className="grid grid-cols-3 gap-2.5">
        <Link
          to="/orders"
          className="tap-spring flex flex-col items-center justify-center gap-1 rounded-2xl border border-black/8 bg-white p-3 text-center shadow-2xs hover:border-[#070A11] dark:border-white/10 dark:bg-[#111827]"
        >
          <Package className="h-4 w-4 text-[#C59824]" />
          <span className="text-xs font-extrabold text-[#171717] dark:text-white">Orders</span>
        </Link>

        <button
          type="button"
          onClick={() => setShowAddresses((v) => !v)}
          className="tap-spring flex flex-col items-center justify-center gap-1 rounded-2xl border border-black/8 bg-white p-3 text-center shadow-2xs hover:border-[#070A11] dark:border-white/10 dark:bg-[#111827] cursor-pointer"
        >
          <MapPin className="h-4 w-4 text-[#0284C7]" />
          <span className="text-xs font-extrabold text-[#171717] dark:text-white">
            Addresses ({addresses.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            document.getElementById("wishlist")?.scrollIntoView({ behavior: "smooth" })
          }
          className="tap-spring flex flex-col items-center justify-center gap-1 rounded-2xl border border-black/8 bg-white p-3 text-center shadow-2xs hover:border-[#070A11] dark:border-white/10 dark:bg-[#111827] cursor-pointer"
        >
          <Heart className="h-4 w-4 text-rose-500" />
          <span className="text-xs font-extrabold text-[#171717] dark:text-white">
            Wishlist ({wishlistItems.length})
          </span>
        </button>
      </div>

      {/* Slim 1-Line Wholesale Row */}
      <Link
        to="/wholesale"
        className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5B842]/40 bg-[#FBF7EB] px-4 py-3 text-xs transition dark:bg-[#151821]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Building2 className="h-4 w-4 shrink-0 text-[#B48811]" />
          <span className="truncate font-bold text-[#171717] dark:text-white">
            {user.wholesaleApproved
              ? `Wholesale Approved · ${wholesaleApplication?.businessName ?? "Active"}`
              : wholesaleApplication
                ? `Wholesale: ${formatWholesaleStatus(wholesaleApplication.status)}`
                : "Wholesale B2B Pricing · Apply for carton rates"}
          </span>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-[#737373]" />
      </Link>

      {/* Collapsible Saved Addresses */}
      <section className="rounded-2xl border border-black/8 bg-white p-4 sm:p-5 space-y-3 dark:border-white/10 dark:bg-[#111827]">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowAddresses((v) => !v)}
            className="flex items-center gap-2 text-sm sm:text-base font-extrabold text-[#171717] dark:text-white cursor-pointer"
          >
            <span>Saved Addresses ({addresses.length})</span>
            {showAddresses ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddresses(true);
              setShowAddrForm((p) => !p);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-[#070A11] px-3 py-1.5 text-[11px] font-bold text-[#E5B842] cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>

        {showAddresses && (
          <div className="space-y-3 pt-1">
            {showAddrForm && (
              <form
                onSubmit={handleAddAddress}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5"
              >
                {addrError && (
                  <div className="text-xs font-semibold text-rose-700">
                    {addrError}
                  </div>
                )}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder="Label (Shop / Home)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={addrRecipient}
                    onChange={(e) => setAddrRecipient(e.target.value)}
                    placeholder="Recipient Name"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={addrPhone}
                    onChange={(e) =>
                      setAddrPhone(e.target.value.replace(/[^0-9]/g, "").slice(0, 10))
                    }
                    placeholder="10-digit Mobile"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={addrPincode}
                    onChange={(e) =>
                      setAddrPincode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
                    }
                    placeholder="6-digit PIN Code"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={addrLine1}
                  onChange={(e) => setAddrLine1(e.target.value)}
                  placeholder="Door No., Street, Landmark"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    placeholder="City / Town"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={addrDistrict}
                    onChange={(e) => setAddrDistrict(e.target.value)}
                    placeholder="District"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={addrState}
                    onChange={(e) => setAddrState(e.target.value)}
                    placeholder="State"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] cursor-pointer"
                >
                  Save Address
                </button>
              </form>
            )}

            {addresses.length === 0 ? (
              <p className="text-xs text-[#737373]">
                No saved addresses yet. Add one for faster checkout.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-black/8 p-3 text-xs dark:border-white/10"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5 font-bold text-[#171717] dark:text-white">
                        <span>{addr.label}</span>
                        {addr.isDefault && (
                          <span className="rounded-full bg-[#FBF7EB] px-2 py-0.5 text-[10px] text-[#8F6B13]">
                            Default
                          </span>
                        )}
                      </div>
                      <div className="text-[#52525B] dark:text-slate-300">
                        {addr.recipientName} · {addr.phone}
                      </div>
                      <div className="text-[#737373] dark:text-slate-400">
                        {formatDedupedAddressLine([
                          addr.line1,
                          addr.line2,
                          addr.city,
                          addr.district,
                          addr.state,
                        ])}{" "}
                        – <strong>{addr.pincode}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={async () => {
                            await setDefaultCustomerAddress(addr.id);
                            await refreshAccount();
                          }}
                          className="rounded-lg border border-black/10 px-2 py-1 text-[10.5px] font-bold text-[#171717] dark:border-white/15 dark:text-white cursor-pointer"
                        >
                          Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteCustomerAddress(addr.id);
                          await refreshAccount();
                        }}
                        aria-label={`Delete ${addr.label} address`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Collapsible Profile & Display Settings */}
      <section className="rounded-2xl border border-black/8 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-[#111827]">
        <button
          type="button"
          onClick={() => setShowProfileForm((v) => !v)}
          className="flex w-full items-center justify-between text-sm sm:text-base font-extrabold text-[#171717] dark:text-white cursor-pointer"
        >
          <span>Profile, Language &amp; Theme Settings</span>
          {showProfileForm ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showProfileForm && (
          <form onSubmit={handleProfileSave} className="mt-4 space-y-3 border-t border-black/5 pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-bold text-[#171717] dark:text-slate-200">
                  Full Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label htmlFor="prof-lang" className="block text-xs font-bold text-[#171717] dark:text-slate-200">
                  Language
                </label>
                <select
                  id="prof-lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as PreferredLanguage)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs"
                >
                  {(Object.keys(LANGUAGE_LABELS) as PreferredLanguage[]).map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_LABELS[code]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="inline-flex rounded-xl border border-slate-300 bg-slate-50 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={`rounded-lg px-3 py-1 cursor-pointer ${theme === "light" ? "bg-[#070A11] text-[#E5B842]" : "text-slate-600"}`}
                >
                  Daylight
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={`rounded-lg px-3 py-1 cursor-pointer ${theme === "dark" ? "bg-[#070A11] text-[#E5B842]" : "text-slate-600"}`}
                >
                  Obsidian
                </button>
              </div>

              <div className="flex items-center gap-4 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={notifOrders} onChange={(e) => setNotifOrders(e.target.checked)} />
                  Orders
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={notifOffers} onChange={(e) => setNotifOffers(e.target.checked)} />
                  Offers
                </label>
              </div>
            </div>

            {profileMsg && (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                {profileMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-xl bg-[#070A11] px-5 py-2 text-xs font-bold text-[#E5B842] cursor-pointer"
            >
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </form>
        )}
      </section>

      {/* Saved Wishlist */}
      <section id="wishlist" className="scroll-mt-24 space-y-3">
        <div className="flex items-center gap-2">
          <Heart className="h-4 w-4 text-rose-600" />
          <h2 className="text-base sm:text-lg font-extrabold text-[#171717] dark:text-white">
            Wishlist ({wishlistItems.length})
          </h2>
        </div>
        {wishlistItems.length === 0 ? (
          <EmptyState
            icon={Heart}
            compact
            title="No saved items yet"
            description="Tap the heart on any item to save it for quick restocking."
            primaryAction={{ label: "Browse Catalog", to: "/catalog" }}
          />
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            {wishlistItems.map((item) => (
              <ProductPreviewCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      {/* Quiet Corner Legal & Account Deletion Controls */}
      <div className="border-t border-black/8 pt-4 space-y-3 text-xs text-[#737373] dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:underline">Privacy Policy</Link>
            <Link to="/terms" className="hover:underline">Terms</Link>
            <a href="tel:9347453135" className="hover:underline">Help: 9347453135</a>
          </div>
          {!confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="font-semibold text-rose-600 hover:underline cursor-pointer"
            >
              Delete account
            </button>
          )}
        </div>

        {confirmDelete && (
          <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
            <input
              type="text"
              value={deletionReason}
              onChange={(e) => setDeletionReason(e.target.value)}
              placeholder="Optional reason for account deletion"
              className="w-full rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs text-[#171717]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDeleteAccount}
                className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Confirm &amp; Sign Out
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
