import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router";
import {
  ChevronDown,
  Heart,
  LogIn,
  MapPin,
  Menu,
  Phone,
  Search,
  Shield,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useDelivery } from "../context/DeliveryContext";
import { RaisLogo } from "./RaisLogo";
import { SearchOverlay } from "./SearchOverlay";

const CENTER_NAV = [
  { label: "Packaging", to: "/catalog?fulfilment=NATIONAL_PACKAGING" },
  { label: "Frozen Foods", to: "/catalog?fulfilment=LOCAL_FROZEN" },
  { label: "Best Sellers", to: "/catalog?tag=best_seller" },
  { label: "Brands", to: "/catalog#brands" },
  { label: "Bulk Orders", to: "/wholesale" },
];

export function Header() {
  const { activeDelivery, setPinModalOpen } = useDelivery();
  const { user, loadingAuth, wishlistIds } = useAuth();
  const { cartCount, openDrawer } = useCart();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    const onCloseOverlay = (e: Event) => {
      if (searchOpen) {
        e.preventDefault();
        setSearchOpen(false);
        return;
      }
      if (mobileMenuOpen) {
        e.preventDefault();
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onShortcut);
    window.addEventListener("rais:close-overlay", onCloseOverlay);
    return () => {
      window.removeEventListener("keydown", onShortcut);
      window.removeEventListener("rais:close-overlay", onCloseOverlay);
    };
  }, [searchOpen, mobileMenuOpen]);

  const firstName = user?.fullName.split(" ")[0] ?? "";
  const wishlistCount = wishlistIds.length;
  const wishlistAria = `Wishlist (${wishlistCount} ${wishlistCount === 1 ? "item" : "items"})`;
  const cartAria = `Shopping cart (${cartCount} ${cartCount === 1 ? "item" : "items"})`;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#EAE9E4] bg-white/95 backdrop-blur-md">
        {/* Top Utility & Location Bar */}
        <div className="bg-[#070A11] pt-[env(safe-area-inset-top)] text-white text-xs overflow-hidden">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-1.5 sm:px-6">
            <button
              type="button"
              onClick={() => setPinModalOpen(true)}
              className="inline-flex min-h-[36px] min-w-0 max-w-full items-center gap-1.5 font-medium text-slate-200 hover:text-[#E5B842] transition cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E5B842]" />
              <span className="truncate sm:hidden">
                {activeDelivery?.location
                  ? `${activeDelivery.location.city} (${activeDelivery.pincode}) · ${
                      activeDelivery.frozen.eligible ? "All Items" : "Pkg Only"
                    }`
                  : "Set Delivery PIN"}
              </span>
              <span className="hidden truncate sm:inline">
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

            <div className="flex shrink-0 items-center gap-3 sm:gap-4">
              {user && (
                <Link
                  to="/orders"
                  className="hidden sm:inline font-medium text-slate-300 hover:text-white"
                >
                  My Orders
                </Link>
              )}
              {user?.role === "ADMIN" && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1 rounded bg-[#E5B842] px-2 py-0.5 text-[11px] font-bold text-[#070A11] hover:bg-[#f0c75a]"
                >
                  <Shield className="h-3 w-3" />
                  Admin Dashboard
                </Link>
              )}
              <a
                href="tel:9347453135"
                className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-slate-200 hover:text-[#E5B842] transition"
              >
                <Phone className="h-3 w-3 text-[#38BDF8]" />
                <span>9347453135</span>
              </a>
            </div>
          </div>
        </div>

        {/* Main Navigation Row */}
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            {/* Left: Brand Logo */}
            <Link to="/" className="shrink-0 focus:outline-none">
              <RaisLogo />
            </Link>

            {/* Centre: Core Storefront Navigation */}
            <nav
              aria-label="Main storefront categories"
              className="hidden lg:flex items-center gap-7 text-sm font-semibold text-[#171717]"
            >
              {CENTER_NAV.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className="relative py-1 text-[#171717] transition hover:text-[#C59824] underline-offset-8 hover:underline decoration-[#E5B842] decoration-2"
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            {/* Right: Search, Account, Wishlist, Cart */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search RAIS products"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-2 rounded-lg border border-[#E6E5E1] bg-[#F7F7F5] px-2.5 py-2 sm:px-3.5 text-xs font-medium text-[#737373] hover:border-[#070A11] hover:text-[#171717] transition cursor-pointer"
              >
                <Search className="h-4 w-4 text-[#171717]" />
                <span className="hidden md:inline">Search products...</span>
              </button>

              <Link
                to={user ? "/account#wishlist" : "/login?next=/account"}
                aria-label={wishlistAria}
                className="relative hidden sm:inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#E6E5E1] bg-white p-2 text-[#171717] hover:border-[#070A11] transition"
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
                  className="hidden sm:block h-[40px] w-24 animate-pulse rounded-lg border border-[#E6E5E1] bg-[#F7F7F5]"
                />
              ) : user ? (
                <Link
                  to="/account"
                  className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E6E5E1] bg-white px-3 py-2 text-xs font-bold text-[#171717] hover:border-[#070A11] transition"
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
                  className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E6E5E1] bg-white px-3 py-2 text-xs font-bold text-[#171717] hover:border-[#070A11] transition"
                >
                  <LogIn className="h-4 w-4" />
                  <span>Sign In</span>
                </Link>
              )}

              <button
                type="button"
                onClick={openDrawer}
                aria-label={cartAria}
                className="relative inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#070A11] px-3 py-2 text-xs font-bold text-white hover:bg-slate-900 transition cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4 text-[#E5B842]" />
                <span className="hidden sm:inline">Cart</span>
                <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-[#E5B842] px-1.5 py-0.5 text-[10px] font-extrabold text-[#070A11]">
                  {cartCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                className="inline-flex lg:hidden min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#E6E5E1] p-2 text-[#171717] hover:bg-[#F7F7F5]"
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Menu Drawer */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile drawer menu"
              className="mt-3 flex flex-col gap-1 rounded-xl border border-[#EAE9E4] bg-[#F7F7F5] p-3 lg:hidden"
            >
              {CENTER_NAV.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-[#171717] hover:bg-white"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to="/catalog"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[#171717] hover:bg-white"
              >
                All Catalogue
              </Link>
              {user?.role === "ADMIN" && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg bg-[#E5B842]/20 px-3 py-2 text-sm font-bold text-[#070A11]"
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
                className="mt-1 rounded-lg bg-[#070A11] px-3 py-2 text-left text-xs font-bold text-[#E5B842]"
              >
                Change Delivery PIN ({activeDelivery?.pincode ?? "516269"})
              </button>
            </nav>
          )}
        </div>
      </header>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
