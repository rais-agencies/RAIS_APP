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
    `relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 min-h-[52px] text-[10px] font-semibold tracking-tight transition ${
      isActive
        ? "text-[#070A11] dark:text-white"
        : "text-[#737373] dark:text-[#94A3B8]"
    }`;

  return (
    <nav
      aria-label="Mobile app navigation"
      className="fixed inset-x-3 bottom-[max(0.6rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-between rounded-[22px] border border-black/10 bg-white/88 px-1.5 py-1 shadow-[0_14px_40px_rgba(0,0,0,0.34)] backdrop-blur-2xl dark:border-white/12 dark:bg-[#0B101C]/86 md:hidden"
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
              className={`h-[19px] w-[19px] ${isActive ? "text-[#C59824] dark:text-[#E5B842]" : ""}`}
            />
            <span>{t.navHome}</span>
            {isActive && (
              <span className="h-0.5 w-3.5 rounded-full bg-[#C59824] dark:bg-[#E5B842]" />
            )}
          </>
        )}
      </NavLink>

      <Link
        to="/catalog"
        onClick={() => triggerHapticTap("light")}
        className={itemClass(isExploreActive)}
      >
        <Compass
          className={`h-[19px] w-[19px] ${isExploreActive ? "text-[#C59824] dark:text-[#E5B842]" : ""}`}
        />
        <span>{t.navExplore}</span>
        {isExploreActive && (
          <span className="h-0.5 w-3.5 rounded-full bg-[#C59824] dark:bg-[#E5B842]" />
        )}
      </Link>

      <Link
        to="/assistant"
        onClick={() => triggerHapticTap("medium")}
        className="flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-bold"
      >
        <span
          className={`flex h-8 w-12 items-center justify-center rounded-2xl transition ${
            isAssistantActive
              ? "bg-gradient-to-br from-[#F7D364] to-[#D4A11F] text-[#05070C] shadow-[0_4px_18px_rgba(229,184,66,0.45)] keep-dark-ink"
              : "bg-gradient-to-br from-[#F2CA55] to-[#C8971C] text-[#05070C] shadow-[0_4px_16px_rgba(229,184,66,0.28)] keep-dark-ink"
          }`}
        >
          <Sparkles className="h-4 w-4 keep-dark-ink" />
        </span>
        <span
          className={
            isAssistantActive
              ? "text-[#C59824] dark:text-[#E5B842]"
              : "text-[#171717] dark:text-slate-200"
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
        className="flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-semibold text-[#171717] dark:text-slate-200 cursor-pointer"
      >
        <div className="relative">
          <ShoppingBag className="h-[19px] w-[19px]" />
          <span className="font-mono-tech absolute -right-2 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#E5B842] px-1 text-[9px] font-extrabold text-[#05070C] keep-dark-ink">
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
          className={`h-[19px] w-[19px] ${isAccountActive ? "text-[#C59824] dark:text-[#E5B842]" : ""}`}
        />
        <span>{loadingAuth ? t.navAccount : user ? t.navAccount : "Login"}</span>
        {isAccountActive && (
          <span className="h-0.5 w-3.5 rounded-full bg-[#C59824] dark:bg-[#E5B842]" />
        )}
      </Link>
    </nav>
  );
}
