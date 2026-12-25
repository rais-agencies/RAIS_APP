import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import {
  Bell,
  CheckCheck,
  ChevronDown,
  Flame,
  Globe,
  Heart,
  LogIn,
  MapPin,
  Menu,
  Moon,
  Phone,
  Search,
  Shield,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Sun,
  Truck,
  User,
  X,
} from "lucide-react";
import {
  LANGUAGE_LABELS,
  type CategorySummary,
  type PreferredLanguage,
  type UserNotificationItem,
} from "@rais/shared";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useDelivery } from "../context/DeliveryContext";
import { useThemeLanguage } from "../context/ThemeLanguageContext";
import {
  fetchMyNotifications,
  fetchStorefrontHome,
  markNotificationRead,
  updateMyProfile,
} from "../lib/api";
import { triggerHapticTap } from "../lib/haptics";
import { RaisLogo } from "./RaisLogo";
import { SearchOverlay } from "./SearchOverlay";

const NAV_LINKS = [
  { label: "Deals", to: "/catalog?tag=offers", hot: true },
  { label: "Frozen Foods", to: "/catalog?fulfilment=LOCAL_FROZEN", hot: false },
  {
    label: "Packaging",
    to: "/catalog?fulfilment=NATIONAL_PACKAGING",
    hot: false,
  },
  { label: "Best Sellers", to: "/catalog?tag=best_seller", hot: false },
  { label: "Wholesale", to: "/wholesale", hot: false },
];

export function Header() {
  const navigate = useNavigate();
  const { activeDelivery, setPinModalOpen } = useDelivery();
  const { user, loadingAuth, wishlistIds } = useAuth();
  const { cartCount, openDrawer } = useCart();
  const { theme, toggleTheme, language, setLanguage, t } = useThemeLanguage();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetchStorefrontHome()
      .then((res) => {
        if (active && res.categories) {
          setCategories(res.categories);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    let active = true;
    fetchMyNotifications()
      .then((res) => {
        if (!active) return;
        setNotifications(res.items);
        setUnreadCount(res.unreadCount);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === "Escape") {
        setCatMenuOpen(false);
        setNotifOpen(false);
      }
    };
    const onCloseOverlay = (e: Event) => {
      if (searchOpen) {
        e.preventDefault();
        setSearchOpen(false);
        return;
      }
      if (notifOpen) {
        e.preventDefault();
        setNotifOpen(false);
        return;
      }
      if (catMenuOpen) {
        e.preventDefault();
        setCatMenuOpen(false);
        return;
      }
      if (mobileMenuOpen) {
        e.preventDefault();
        setMobileMenuOpen(false);
      }
    };
    const onDocClick = (e: MouseEvent) => {
      if (
        catMenuOpen &&
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setCatMenuOpen(false);
      }
      if (
        notifOpen &&
        notifRef.current &&
        !notifRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onShortcut);
    window.addEventListener("rais:close-overlay", onCloseOverlay);
    document.addEventListener("mousedown", onDocClick);
    return () => {
      window.removeEventListener("keydown", onShortcut);
      window.removeEventListener("rais:close-overlay", onCloseOverlay);
      document.removeEventListener("mousedown", onDocClick);
    };
  }, [searchOpen, notifOpen, catMenuOpen, mobileMenuOpen]);

  const handleToggleTheme = () => {
    triggerHapticTap("light");
    const nextTheme = theme === "light" ? "dark" : "light";
    toggleTheme();
    if (user) {
      void updateMyProfile({
        fullName: user.fullName,
        preferredLanguage: language,
        themeMode: nextTheme,
      }).catch(() => {});
    }
  };

  const handleLanguageChange = (nextLang: PreferredLanguage) => {
    triggerHapticTap("light");
    setLanguage(nextLang);
    if (user) {
      void updateMyProfile({
        fullName: user.fullName,
        preferredLanguage: nextLang,
        themeMode: theme,
      }).catch(() => {});
    }
  };

  const handleOpenNotifications = () => {
    triggerHapticTap("light");
    const nextOpen = !notifOpen;
    setNotifOpen(nextOpen);
    if (nextOpen && user) {
      void fetchMyNotifications()
        .then((res) => {
          setNotifications(res.items);
          setUnreadCount(res.unreadCount);
        })
        .catch(() => {});
    }
  };

  const handleNotificationClick = async (item: UserNotificationItem) => {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      void markNotificationRead(item.id).catch(() => {});
    }
    setNotifOpen(false);
    if (item.actionUrl) {
      navigate(item.actionUrl);
    }
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    void markNotificationRead().catch(() => {});
  };

  const firstName = user?.fullName.split(" ")[0] ?? "";
  const wishlistCount = wishlistIds.length;
  const wishlistAria = `Wishlist (${wishlistCount} ${wishlistCount === 1 ? "item" : "items"})`;
  const cartAria = `Shopping cart (${cartCount} ${cartCount === 1 ? "item" : "items"})`;

  const frozenCats = categories.filter(
    (c) => c.fulfilmentType === "LOCAL_FROZEN",
  );
  const packagingCats = categories.filter(
    (c) => c.fulfilmentType === "NATIONAL_PACKAGING",
  );

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-black/5 bg-white/88 backdrop-blur-2xl print:hidden">
        {/* Desktop Utility Strip — Hidden on Mobile for Single Slim 54px App Header */}
        <div className="hidden lg:block bg-[#05070C] border-b border-white/[0.06] text-white text-xs">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-6 py-1.5">
            <button
              type="button"
              onClick={() => setPinModalOpen(true)}
              className="inline-flex h-7 items-center gap-1.5 font-medium text-slate-200 hover:text-[#E5B842] transition cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E5B842]" />
              <span className="truncate">
                {activeDelivery?.location
                  ? `Delivering to ${activeDelivery.location.city} (${activeDelivery.pincode}) · ${
                      activeDelivery.frozen.eligible
                        ? "Packaging + 50 km Frozen Eligible"
                        : "Nationwide Packaging Only"
                    }`
                  : "Select delivery PIN code (Rayachoty 50 km / All-India)"}
              </span>
              <ChevronDown className="h-3 w-3 shrink-0 text-[#E5B842]" />
            </button>

            <div className="flex shrink-0 items-center gap-4">
              <label className="inline-flex h-7 items-center gap-1 text-[11px] font-semibold text-slate-300 hover:text-white">
                <Globe className="h-3 w-3 text-[#38BDF8]" aria-hidden="true" />
                <span className="sr-only">Language</span>
                <select
                  aria-label="Select store language"
                  value={language}
                  onChange={(e) =>
                    handleLanguageChange(e.target.value as PreferredLanguage)
                  }
                  className="bg-transparent text-[11px] font-bold text-slate-100 focus:outline-none cursor-pointer border-none! px-0.5!"
                >
                  {(Object.keys(LANGUAGE_LABELS) as PreferredLanguage[]).map(
                    (code) => (
                      <option key={code} value={code} className="bg-[#05070C] text-white">
                        {LANGUAGE_LABELS[code]}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label={
                  theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
                }
                className="inline-flex h-7 items-center gap-1 rounded-full text-[11px] font-bold text-slate-200 hover:text-[#E5B842] cursor-pointer"
              >
                {theme === "dark" ? (
                  <Sun className="h-3.5 w-3.5 text-[#E5B842]" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-[#38BDF8]" />
                )}
                <span>{theme === "dark" ? "Light" : "Dark"}</span>
              </button>

              {user && (
                <Link
                  to="/orders"
                  className="font-medium text-slate-300 hover:text-white"
                >
                  My Orders
                </Link>
              )}
              {user?.role === "ADMIN" && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1 rounded bg-[#E5B842] px-2 py-0.5 text-[11px] font-bold text-[#05070C] hover:bg-[#f0c75a]"
                >
                  <Shield className="h-3 w-3" />
                  <span>Admin Dashboard</span>
                </Link>
              )}
              <a
                href="tel:9347453135"
                className="inline-flex h-7 items-center gap-1.5 font-semibold text-slate-200 hover:text-[#E5B842] transition"
              >
                <Phone className="h-3 w-3 text-[#38BDF8]" />
                <span>9347453135</span>
              </a>
            </div>
          </div>
        </div>

        {/* Single Sleek Glass Header Bar */}
        <div className="mx-auto max-w-7xl px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:px-6 lg:py-2.5">
          <div className="flex items-center justify-between gap-2 min-w-0">
            {/* Left: RAIS Emblem + Compact Mobile Live PIN Radar */}
            <div className="flex items-center gap-2 min-w-0">
              <Link to="/" className="shrink-0 focus:outline-none">
                <RaisLogo />
              </Link>
              <button
                type="button"
                onClick={() => setPinModalOpen(true)}
                className="inline-flex lg:hidden shrink-0 items-center gap-1 rounded-full bg-black/5 dark:bg-white/[0.08] px-2 py-1 text-[11px] font-semibold text-[#171717] dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    activeDelivery?.frozen.eligible === false
                      ? "bg-[#E5B842]"
                      : "bg-[#38BDF8]"
                  }`}
                />
                <span className="font-mono-tech">
                  {activeDelivery?.pincode ?? "516269"}
                </span>
                <ChevronDown className="h-3 w-3 shrink-0 opacity-65" />
              </button>
            </div>

            {/* Centre: Nyork-inspired Shop By Category Dropdown + Links */}
            <nav
              aria-label="Main storefront categories"
              className="hidden lg:flex items-center gap-2.5 xl:gap-3.5 text-[12.5px] font-bold text-[#171717] dark:text-[#F8FAFC] min-w-0"
            >
              <div ref={dropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setCatMenuOpen((v) => !v)}
                  aria-expanded={catMenuOpen}
                  className="tap-spring inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#E5B842] px-3 py-2 text-[11px] xl:text-xs font-extrabold uppercase tracking-wide text-[#070A11] shadow-xs hover:bg-[#f0c75a] cursor-pointer"
                >
                  <span>{t.shopByCategory}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${catMenuOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {catMenuOpen && (
                  <div className="animate-rais-enter absolute left-0 top-full mt-2.5 w-[640px] rounded-2xl border border-[#EAE9E4] bg-white p-5 shadow-2xl ring-1 ring-[#070A11]/5 z-50">
                    <div className="grid grid-cols-2 gap-6">
                      {/* Frozen Column */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between border-b border-[#EAE9E4] pb-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0284C7]">
                            <Snowflake className="h-3.5 w-3.5" />
                            Frozen (50 km Rayachoty)
                          </span>
                          <Link
                            to="/catalog?fulfilment=LOCAL_FROZEN"
                            onClick={() => setCatMenuOpen(false)}
                            className="text-[11px] font-bold text-[#737373] hover:text-[#070A11]"
                          >
                            View all
                          </Link>
                        </div>
                        <div className="grid gap-1">
                          {frozenCats.map((cat) => (
                            <Link
                              key={cat.id}
                              to={`/categories/${cat.slug}`}
                              onClick={() => setCatMenuOpen(false)}
                              className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-[#F0F9FF] transition"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={
                                    cat.imageUrl ||
                                    "/assets/placeholders/frozen-coldchain-view.svg"
                                  }
                                  alt=""
                                  className="h-7 w-7 shrink-0 rounded-lg object-cover border border-[#EAE9E4]"
                                />
                                <span className="truncate text-xs font-semibold text-[#171717]">
                                  {cat.name}
                                </span>
                              </div>
                              <span className="text-[10px] font-bold text-[#737373]">
                                {cat.productCount}
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>

                      {/* Packaging & Pantry Column */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between border-b border-[#EAE9E4] pb-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#9A7110]">
                            <Truck className="h-3.5 w-3.5" />
                            Packaging &amp; Pantry (Pan-India)
                          </span>
                          <Link
                            to="/catalog?fulfilment=NATIONAL_PACKAGING"
                            onClick={() => setCatMenuOpen(false)}
                            className="text-[11px] font-bold text-[#737373] hover:text-[#070A11]"
                          >
                            View all
                          </Link>
                        </div>
                        <div className="grid gap-1">
                          {packagingCats.map((cat) => (
                            <Link
                              key={cat.id}
                              to={`/categories/${cat.slug}`}
                              onClick={() => setCatMenuOpen(false)}
                              className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-[#FBF7EB] transition"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={
                                    cat.imageUrl ||
                                    "/assets/placeholders/packaging-spec-view.svg"
                                  }
                                  alt=""
                                  className="h-7 w-7 shrink-0 rounded-lg object-cover border border-[#EAE9E4]"
                                />
                                <span className="truncate text-xs font-semibold text-[#171717]">
                                  {cat.name}
                                </span>
                              </div>
                              <span className="text-[10px] font-bold text-[#737373]">
                                {cat.productCount}
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className="inline-flex items-center gap-1 py-1 text-[#171717] transition hover:text-[#B98916] underline-offset-8 hover:underline decoration-[#E5B842] decoration-2 whitespace-nowrap dark:text-[#F8FAFC] dark:hover:text-[#E5B842]"
                >
                  {item.hot && (
                    <Flame className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                </NavLink>
              ))}
              <NavLink
                to="/assistant"
                className="inline-flex items-center gap-1 rounded-full bg-[#070A11] px-2.5 py-1 text-[11px] font-extrabold text-[#E5B842] hover:bg-slate-900 whitespace-nowrap dark:bg-[#171F2B] dark:ring-1 dark:ring-[#E5B842]/40"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>{t.navAssistant}</span>
              </NavLink>
            </nav>

            {/* Right: Mobile Ghost Quick Controls + Desktop Action Bar */}
            <div className="flex items-center gap-1 shrink-0">
              {/* Mobile Quick Language Pill Cycler (Clean Non-Select Control) */}
              <button
                type="button"
                onClick={() => {
                  const order: PreferredLanguage[] = ["en", "te", "hi"];
                  const next = order[(order.indexOf(language) + 1) % order.length] ?? "en";
                  handleLanguageChange(next);
                }}
                aria-label={`${language === "en" ? "EN" : language === "te" ? "తె" : "हि"} — Switch store language`}
                className="inline-flex lg:hidden h-7 items-center justify-center rounded-full bg-black/5 dark:bg-white/[0.08] px-2 text-[10.5px] font-mono-tech font-bold text-[#171717] dark:text-slate-100 cursor-pointer"
              >
                {language === "en" ? "EN" : language === "te" ? "తె" : "हि"}
              </button>

              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label={
                  theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
                }
                className="inline-flex lg:hidden h-7 w-7 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#171717] dark:text-slate-200 cursor-pointer"
              >
                {theme === "dark" ? (
                  <Sun className="h-3.5 w-3.5 text-[#E5B842]" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-[#0284C7]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search RAIS products"
                className="tap-spring inline-flex h-7 w-7 sm:min-h-[38px] sm:w-auto sm:min-w-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full hover:bg-black/5 dark:hover:bg-white/10 p-1.5 sm:px-2.5 text-xs font-medium text-[#171717] cursor-pointer"
              >
                <Search className="h-4 w-4 shrink-0" />
                <span className="hidden 2xl:inline">Search</span>
              </button>

              {/* Notification Bell Drawer */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={handleOpenNotifications}
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                  className="tap-spring relative inline-flex h-7 w-7 sm:min-h-[38px] sm:min-w-[38px] items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 p-1.5 sm:p-2 text-[#171717] cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="animate-rais-enter absolute right-0 top-full mt-2 w-80 max-w-[90vw] rounded-2xl border border-[#EAE9E4] bg-white p-4 shadow-2xl z-50">
                    <div className="flex items-center justify-between border-b border-[#EAE9E4] pb-2.5">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#070A11]">
                        Updates &amp; Alerts
                      </span>
                      {user && unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark read
                        </button>
                      )}
                    </div>

                    {!user ? (
                      <div className="py-5 text-center space-y-2.5">
                        <p className="text-xs text-[#737373]">
                          Sign in to receive live order status, dispatch tracking, and wholesale updates.
                        </p>
                        <Link
                          to="/login"
                          onClick={() => setNotifOpen(false)}
                          className="inline-flex rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842]"
                        >
                          Sign In
                        </Link>
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="py-5 text-center text-xs text-[#737373]">
                        No notifications yet. Order &amp; wholesale updates appear here automatically.
                      </div>
                    ) : (
                      <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => void handleNotificationClick(n)}
                            className={`w-full rounded-xl p-2.5 text-left transition cursor-pointer ${
                              n.isRead
                                ? "bg-transparent hover:bg-[#F7F7F5]"
                                : "bg-[#FBF7EB] ring-1 ring-[#E5B842]/40 hover:bg-[#F7EFC9]/40"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#070A11]">
                                {n.title}
                              </span>
                              {!n.isRead && (
                                <span className="h-2 w-2 rounded-full bg-rose-500 shrink-0" />
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#737373] line-clamp-2">
                              {n.body}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <Link
                to={user ? "/account#wishlist" : "/login?next=/account"}
                aria-label={wishlistAria}
                className="tap-spring relative hidden sm:inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-[#E6E5E1] bg-white p-2 text-[#171717] hover:border-[#070A11]"
              >
                <Heart className="h-4 w-4" />
                {wishlistIds.length > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#070A11] px-1 text-[10px] font-bold text-[#E5B842]">
                    {wishlistIds.length}
                  </span>
                )}
              </Link>

              {loadingAuth ? (
                <div
                  aria-hidden="true"
                  className="hidden sm:block h-[38px] w-[100px] animate-pulse rounded-xl border border-[#E6E5E1] bg-[#F7F7F5]"
                />
              ) : user ? (
                <Link
                  to="/account"
                  className="tap-spring hidden sm:inline-flex h-[38px] min-w-[100px] items-center justify-center gap-1.5 rounded-xl border border-[#E6E5E1] bg-white px-3 py-2 text-xs font-bold text-[#171717] hover:border-[#070A11]"
                >
                  <User className="h-4 w-4 text-[#070A11]" />
                  <span className="max-w-[84px] truncate">{firstName}</span>
                  {user.wholesaleApproved && (
                    <span className="rounded bg-[#E5B842]/25 px-1.5 py-0.5 text-[10px] font-extrabold text-[#070A11]">
                      B2B
                    </span>
                  )}
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="tap-spring hidden sm:inline-flex h-[38px] min-w-[100px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E6E5E1] bg-white px-3 py-2 text-xs font-bold text-[#171717] hover:border-[#070A11]"
                >
                  <LogIn className="h-4 w-4 shrink-0" />
                  <span>Sign In</span>
                </Link>
              )}

              <button
                type="button"
                onClick={openDrawer}
                aria-label={cartAria}
                className="tap-spring relative hidden md:inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#070A11] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-900 dark:bg-[#171F2B] dark:ring-1 dark:ring-[#E5B842]/45 cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4 text-[#E5B842]" />
                <span>Cart</span>
                <span className="font-mono-tech inline-flex min-w-[1.2rem] items-center justify-center rounded-full bg-[#E5B842] px-1.5 py-0.5 text-[10px] font-extrabold text-[#05070C] keep-dark-ink">
                  {cartCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                className="tap-spring inline-flex lg:hidden h-7 w-7 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 p-1 text-[#171717]"
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile App Menu Drawer */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile drawer menu"
              className="animate-rais-enter mt-3 max-h-[75vh] overflow-y-auto space-y-3 rounded-2xl border border-[#EAE9E4] bg-white p-3.5 shadow-xl lg:hidden"
            >
              <div className="grid grid-cols-2 gap-2">
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-extrabold transition ${
                      item.hot
                        ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                        : "bg-[#F7F7F5] text-[#171717] hover:bg-[#EAE9E4]"
                    }`}
                  >
                    {item.hot && <Flame className="h-3.5 w-3.5 shrink-0" />}
                    <span>{item.label}</span>
                  </Link>
                ))}
                <Link
                  to="/catalog"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-1.5 rounded-xl bg-[#070A11] px-3 py-2.5 text-xs font-extrabold text-[#E5B842]"
                >
                  All 15 Categories
                </Link>
              </div>

              {categories.length > 0 && (
                <div className="space-y-2 border-t border-[#F2F1EC] pt-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#737373]">
                    Quick Browse Departments
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {categories.slice(0, 10).map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/categories/${cat.slug}`}
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl border border-[#EAE9E4] bg-[#FAF9F6] px-2.5 py-2 text-xs font-bold text-[#171717]"
                      >
                        <img
                          src={
                            cat.imageUrl ||
                            "/assets/placeholders/packaging-spec-view.svg"
                          }
                          alt=""
                          width={24}
                          height={24}
                          loading="lazy"
                          decoding="async"
                          className="h-6 w-6 shrink-0 rounded-lg object-cover"
                        />
                        <span className="leading-snug">{cat.name}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {user?.role === "ADMIN" && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-xl bg-[#E5B842]/20 px-3 py-2.5 text-xs font-extrabold text-[#070A11]"
                >
                  Admin Dashboard
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setPinModalOpen(true);
                }}
                className="w-full rounded-xl bg-[#070A11] px-3 py-2.5 text-left text-xs font-bold text-[#E5B842]"
              >
                Change Delivery PIN ({activeDelivery?.pincode ?? "516269"})
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F2F1EC] pt-2 text-[11px] font-semibold text-[#737373]">
                <Link
                  to="/privacy"
                  onClick={() => setMobileMenuOpen(false)}
                  className="hover:text-[#070A11]"
                >
                  Privacy Policy
                </Link>
                <Link
                  to="/terms"
                  onClick={() => setMobileMenuOpen(false)}
                  className="hover:text-[#070A11]"
                >
                  Terms
                </Link>
                <Link
                  to="/delete-account"
                  onClick={() => setMobileMenuOpen(false)}
                  className="hover:text-rose-600"
                >
                  Delete Account
                </Link>
              </div>
            </nav>
          )}
        </div>
      </header>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
