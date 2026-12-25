import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  Building2,
  CheckCircle2,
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
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-8">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#E5E2D8] bg-white p-5 sm:p-8 text-[#171717] shadow-xs dark:border-white/10 dark:bg-[#070A11] dark:text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5B842]/40 bg-[#FBF7EB] px-3 py-1 text-xs font-bold text-[#8F6B13] dark:border-white/10 dark:bg-white/10 dark:text-[#E5B842]">
              <User className="h-3.5 w-3.5" />
              {user.wholesaleApproved
                ? "Approved Wholesale Partner"
                : user.role === "ADMIN"
                  ? "Store Administrator"
                  : "Retail Customer Account"}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">{user.fullName}</h1>
          <p className="text-xs text-[#737373] dark:text-slate-300">
            {[user.email, user.phone].filter(Boolean).join(" · ")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {user.role === "ADMIN" && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 rounded-xl bg-[#E5B842] px-4 py-2.5 text-xs font-bold text-[#070A11] keep-dark-ink"
            >
              <Shield className="h-4 w-4 keep-dark-ink" />
              Admin Wholesale Queue
            </Link>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate("/");
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DFDBD0] bg-[#FAF9F6] px-4 py-2.5 text-xs font-semibold text-[#171717] hover:border-[#070A11] dark:border-white/20 dark:bg-transparent dark:text-white dark:hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Wholesale Status Notification Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Building2 className="h-5 w-5 shrink-0 text-[#C59824] mt-0.5" />
          <div>
            <div className="text-sm font-bold text-[#070A11]">
              {user.wholesaleApproved
                ? "Wholesale B2B Access Approved"
                : wholesaleApplication
                  ? `Wholesale Application: ${formatWholesaleStatus(wholesaleApplication.status)}`
                  : "Upgrade to a Wholesale Business Account"}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              {user.wholesaleApproved
                ? `Approved for ${wholesaleApplication?.businessName}. Role-gated wholesale rates are visible across the catalogue.`
                : wholesaleApplication?.status === "PENDING"
                  ? `Submitted for ${wholesaleApplication.businessName}. Awaiting RAIS Admin approval.`
                  : "Restaurants, cafes, QSRs, and shops can apply to unlock trade and carton pricing."}
            </p>
          </div>
        </div>
        <Link
          to="/wholesale"
          className="shrink-0 rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842]"
        >
          {wholesaleApplication ? "View Status" : "Apply Now"}
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Profile Form */}
        <section className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-[#070A11]">
            Profile Details
          </h2>
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label
                htmlFor="prof-name"
                className="block text-xs font-bold text-[#070A11]"
              >
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="prof-lang"
                className="block text-xs font-bold text-[#070A11]"
              >
                Preferred Language
              </label>
              <select
                id="prof-lang"
                value={preferredLanguage}
                onChange={(e) =>
                  setPreferredLanguage(e.target.value as PreferredLanguage)
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm"
              >
                {(Object.keys(LANGUAGE_LABELS) as PreferredLanguage[]).map(
                  (code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_LABELS[code]}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="block text-xs font-bold text-[#070A11] mb-1">
                  Display Theme
                </div>
                <div className="grid grid-cols-2 rounded-xl border border-slate-300 bg-slate-50 p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setTheme("light")}
                    className={`rounded-lg py-1.5 cursor-pointer ${
                      theme === "light"
                        ? "bg-[#070A11] text-[#E5B842]"
                        : "text-slate-600"
                    }`}
                  >
                    Daylight
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme("dark")}
                    className={`rounded-lg py-1.5 cursor-pointer ${
                      theme === "dark"
                        ? "bg-[#070A11] text-[#E5B842]"
                        : "text-slate-600"
                    }`}
                  >
                    Obsidian
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 text-xs font-semibold text-slate-700 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifOrders}
                    onChange={(e) => setNotifOrders(e.target.checked)}
                  />
                  Order alerts
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifOffers}
                    onChange={(e) => setNotifOffers(e.target.checked)}
                  />
                  Offers &amp; drops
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
              className="w-full rounded-xl bg-[#070A11] py-2.5 text-xs font-bold text-[#E5B842] cursor-pointer"
            >
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </form>

          {/* Account Deletion Request */}
          <div className="border-t border-slate-100 pt-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-rose-800">
                Account Deletion &amp; Privacy
              </div>
              <div className="flex items-center gap-3">
                <Link
                  to="/privacy"
                  className="text-[11px] font-semibold text-slate-600 underline hover:text-[#070A11]"
                >
                  Privacy Policy
                </Link>
                <Link
                  to="/terms"
                  className="text-[11px] font-semibold text-slate-600 underline hover:text-[#070A11]"
                >
                  Terms
                </Link>
              </div>
            </div>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="text-xs font-semibold text-rose-700 underline cursor-pointer"
              >
                Request account deletion
              </button>
            ) : (
              <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
                <input
                  type="text"
                  value={deletionReason}
                  onChange={(e) => setDeletionReason(e.target.value)}
                  placeholder="Optional reason for deletion"
                  className="w-full rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs"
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
        </section>

        {/* Saved Addresses */}
        <section className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-[#070A11]">
              Saved Delivery Addresses
            </h2>
            <button
              type="button"
              onClick={() => setShowAddrForm((p) => !p)}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-[#070A11] px-3.5 py-2 text-xs font-bold text-[#E5B842] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Address
            </button>
          </div>

          {showAddrForm && (
            <form
              onSubmit={handleAddAddress}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3"
            >
              {addrError && (
                <div className="text-xs font-semibold text-rose-700">
                  {addrError}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Label (Shop / Home)"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={addrRecipient}
                  onChange={(e) => setAddrRecipient(e.target.value)}
                  placeholder="Recipient Name"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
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
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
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
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <input
                type="text"
                required
                value={addrLine1}
                onChange={(e) => setAddrLine1(e.target.value)}
                placeholder="Door No., Street, Landmark"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  placeholder="City / Town"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={addrDistrict}
                  onChange={(e) => setAddrDistrict(e.target.value)}
                  placeholder="District"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                  placeholder="State"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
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
            <EmptyState
              icon={MapPin}
              compact
              title="No saved addresses yet"
              description="Save your shop, restaurant, or home PIN code once for instant 50 km frozen eligibility and fast checkout."
              primaryAction={{
                label: showAddrForm ? "Hide Address Form" : "Add Delivery Address",
                onClick: () => setShowAddrForm((p) => !p),
              }}
            />
          ) : (
            <div className="space-y-3">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 rounded-2xl border border-slate-200 p-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-bold text-[#070A11]">
                      <MapPin className="h-3.5 w-3.5 text-[#C59824]" />
                      <span>{addr.label}</span>
                      {addr.isDefault && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-950">
                          Default
                        </span>
                      )}
                    </div>
                    <div className="text-slate-700">
                      {addr.recipientName} · {addr.phone}
                    </div>
                    <div className="text-slate-600">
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
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!addr.isDefault && (
                      <button
                        type="button"
                        onClick={async () => {
                          await setDefaultCustomerAddress(addr.id);
                          await refreshAccount();
                        }}
                        className="min-h-[40px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-[#070A11] hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                      >
                        Set Default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteCustomerAddress(addr.id);
                        await refreshAccount();
                      }}
                      aria-label={`Delete ${addr.label} address`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex items-center gap-3">
              <Package className="h-5 w-5 shrink-0 text-[#070A11]" />
              <div>
                <strong className="text-[#070A11]">
                  Order History &amp; Repeat Orders:
                </strong>{" "}
                Track packaging shipments and local frozen deliveries or reorder
                in one click.
              </div>
            </div>
            <Link
              to="/orders"
              className="rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842]"
            >
              View Orders
            </Link>
          </div>
        </section>
      </div>

      {/* Saved Wishlist */}
      <section id="wishlist" className="scroll-mt-28 space-y-4">
        <div className="flex items-center gap-2">
          <Heart className="h-5 w-5 text-rose-600" />
          <h2 className="text-xl font-extrabold text-[#171717]">
            Saved Wishlist ({wishlistItems.length})
          </h2>
        </div>
        {wishlistItems.length === 0 ? (
          <EmptyState
            icon={Heart}
            compact
            title="Your saved wishlist is empty"
            description="Tap the heart icon on any packaging or frozen SKU to keep your repeat procurement list ready here."
            primaryAction={{ label: "Browse Best Sellers", to: "/catalog" }}
          />
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
            {wishlistItems.map((item) => (
              <ProductPreviewCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
