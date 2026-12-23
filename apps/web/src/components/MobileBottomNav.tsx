import { Link, NavLink, useLocation } from "react-router";
import { Compass, Home, ShoppingBag, Sparkles, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useThemeLanguage } from "../context/ThemeLanguageContext";
import { triggerHapticTap } from "../lib/haptics";

export function MobileBottomNav() {
  const { user, loadingAuth } = useAuth();
  const { cartCount, openDrawer } = useCart();
  const { t } = useThemeLanguage();
  const location = useLocation();

  const isAccountActive =
    location.pathname === "/account" || (!user && location.pathname === "/login");
  const isAssistantActive = location.pathname === "/assistant";
  const isExploreActive =
    location.pathname === "/catalog" ||
    location.pathname.startsWith("/categories/") ||
    location.pathname === "/search";

  const itemClass = (isActive: boolean) =>
    `flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] text-[10px] font-semibold transition ${
      isActive
        ? "text-[#070A11] dark:text-[#E5B842]"
        : "text-[#737373] dark:text-[#94A3B8]"
    }`;

  return (
    <nav
      aria-label="Mobile app navigation"
      className="fixed inset-x-0 bottom-0 z-40 flex items-center border-t border-[#E6E5E1] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:border-[#1E293B] dark:bg-[#070A11]/95 md:hidden"
    >
      <NavLink
        to="/"
        end
        onClick={() => triggerHapticTap("light")}
        className={({ isActive }) => itemClass(isActive)}
      >
        {({ isActive }) => (
          <>
            <Home
              className={`h-5 w-5 ${isActive ? "text-[#C59824] dark:text-[#E5B842]" : ""}`}
            />
            <span>{t.navHome}</span>
          </>
        )}
      </NavLink>

      <Link
        to="/catalog"
        onClick={() => triggerHapticTap("light")}
        className={itemClass(isExploreActive)}
      >
        <Compass
          className={`h-5 w-5 ${isExploreActive ? "text-[#C59824] dark:text-[#E5B842]" : ""}`}
        />
        <span>{t.navExplore}</span>
      </Link>

      <Link
        to="/assistant"
        onClick={() => triggerHapticTap("light")}
        className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-bold"
      >
        <span
          className={`flex h-8 w-11 items-center justify-center rounded-xl transition ${
            isAssistantActive
              ? "bg-[#E5B842] text-[#070A11] shadow-sm"
              : "bg-[#070A11] text-[#E5B842] dark:bg-[#171F2B] dark:text-[#E5B842] dark:ring-1 dark:ring-[#E5B842]/40"
          }`}
        >
          <Sparkles className="h-4 w-4" />
        </span>
        <span
          className={
            isAssistantActive
              ? "text-[#070A11] dark:text-[#E5B842]"
              : "text-[#737373] dark:text-[#94A3B8]"
          }
        >
          {t.navAssistant}
        </span>
      </Link>

      <button
        type="button"
        onClick={() => {
          triggerHapticTap("light");
          openDrawer();
        }}
        aria-label={`Open shopping cart (${cartCount} ${cartCount === 1 ? "item" : "items"})`}
        className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold text-[#171717] dark:text-[#F8FAFC]"
      >
        <div className="relative">
          <ShoppingBag className="h-5 w-5" />
          <span className="absolute -right-2 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#E5B842] px-1 text-[9px] font-extrabold text-[#070A11]">
            {cartCount}
          </span>
        </div>
        <span>{t.navCart}</span>
      </button>

      <Link
        to={user ? "/account" : "/login"}
        onClick={() => triggerHapticTap("light")}
        className={itemClass(isAccountActive)}
      >
        <User
          className={`h-5 w-5 ${isAccountActive ? "text-[#C59824] dark:text-[#E5B842]" : ""}`}
        />
        <span>{loadingAuth ? t.navAccount : user ? t.navAccount : "Login"}</span>
      </Link>
    </nav>
  );
}
