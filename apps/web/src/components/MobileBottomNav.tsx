import { Link, NavLink, useLocation } from "react-router";
import { motion } from "framer-motion";
import { Compass, Home, ShoppingBag, Sparkles, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useThemeLanguage } from "../context/ThemeLanguageContext";
import { triggerHapticTap } from "../lib/haptics";

const DOCK_SPRING = { type: "spring", stiffness: 460, damping: 32 } as const;

export function MobileBottomNav() {
  const { user, loadingAuth } = useAuth();
  const { cartCount, openDrawer } = useCart();
  const { t } = useThemeLanguage();
  const location = useLocation();

  const isHomeActive = location.pathname === "/";
  const isAccountActive =
    location.pathname === "/account" || (!user && location.pathname === "/login");
  const isAssistantActive = location.pathname === "/assistant";
  const isExploreActive =
    location.pathname === "/catalog" ||
    location.pathname.startsWith("/categories/") ||
    location.pathname === "/search";

  const itemClass = (isActive: boolean) =>
    `relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 min-h-[52px] text-[10px] font-semibold tracking-tight transition-colors ${
      isActive
        ? "text-[#070A11] dark:text-white"
        : "text-[#737373] dark:text-[#94A3B8]"
    }`;

  return (
    <nav
      aria-label="Mobile app navigation"
      className="fixed inset-x-3 bottom-[max(0.6rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-between rounded-[24px] border border-black/10 bg-white/88 px-1.5 py-1 shadow-[0_14px_40px_rgba(0,0,0,0.4)] backdrop-blur-2xl dark:border-white/15 dark:bg-[#090E1A]/88 md:hidden print:hidden"
    >
      <NavLink
        to="/"
        end
        onClick={() => triggerHapticTap("light")}
        className={({ isActive }) => itemClass(isActive)}
      >
        {({ isActive }) => (
          <>
            {isHomeActive && (
              <motion.span
                layoutId="nexus-dock-pill"
                transition={DOCK_SPRING}
                className="pointer-events-none absolute inset-x-1.5 inset-y-1 rounded-2xl bg-[#E5B842]/12 border border-[#E5B842]/30"
              />
            )}
            <Home
              className={`relative z-10 h-[19px] w-[19px] ${isActive ? "text-[#C59824] dark:text-[#E5B842]" : ""}`}
            />
            <span className="relative z-10">{t.navHome}</span>
          </>
        )}
      </NavLink>

      <Link
        to="/catalog"
        onClick={() => triggerHapticTap("light")}
        className={itemClass(isExploreActive)}
      >
        {isExploreActive && (
          <motion.span
            layoutId="nexus-dock-pill"
            transition={DOCK_SPRING}
            className="pointer-events-none absolute inset-x-1.5 inset-y-1 rounded-2xl bg-[#E5B842]/12 border border-[#E5B842]/30"
          />
        )}
        <Compass
          className={`relative z-10 h-[19px] w-[19px] ${isExploreActive ? "text-[#C59824] dark:text-[#E5B842]" : ""}`}
        />
        <span className="relative z-10">{t.navExplore}</span>
      </Link>

      <Link
        to="/assistant"
        onClick={() => triggerHapticTap("medium")}
        className="relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-bold"
      >
        <motion.span
          whileTap={{ scale: 0.9 }}
          className={`relative flex h-8 w-12 items-center justify-center rounded-2xl transition ${
            isAssistantActive
              ? "bg-gradient-to-br from-[#F7D364] to-[#D4A11F] text-[#05070C] shadow-[0_0_24px_rgba(229,184,66,0.65)] ring-2 ring-[#E5B842]/60 keep-dark-ink"
              : "bg-gradient-to-br from-[#F2CA55] to-[#C8971C] text-[#05070C] shadow-[0_4px_18px_rgba(229,184,66,0.34)] keep-dark-ink"
          }`}
        >
          <Sparkles className="h-4 w-4 keep-dark-ink" />
        </motion.span>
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

      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        onClick={() => {
          triggerHapticTap("light");
          openDrawer();
        }}
        aria-label={`Open shopping cart (${cartCount} ${cartCount === 1 ? "item" : "items"})`}
        className="flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-semibold text-[#171717] dark:text-slate-200 cursor-pointer"
      >
        <div className="relative">
          <ShoppingBag className="h-[19px] w-[19px]" />
          <motion.span
            key={cartCount}
            initial={{ scale: 1.45, rotate: -8 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 520, damping: 20 }}
            className="font-mono-tech absolute -right-2 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#E5B842] px-1 text-[9px] font-extrabold text-[#05070C] keep-dark-ink shadow-[0_0_10px_rgba(229,184,66,0.5)]"
          >
            {cartCount}
          </motion.span>
        </div>
        <span>{t.navCart}</span>
      </motion.button>

      <Link
        to={user ? "/account" : "/login"}
        onClick={() => triggerHapticTap("light")}
        className={itemClass(isAccountActive)}
      >
        {isAccountActive && (
          <motion.span
            layoutId="nexus-dock-pill"
            transition={DOCK_SPRING}
            className="pointer-events-none absolute inset-x-1.5 inset-y-1 rounded-2xl bg-[#E5B842]/12 border border-[#E5B842]/30"
          />
        )}
        <User
          className={`relative z-10 h-[19px] w-[19px] ${isAccountActive ? "text-[#C59824] dark:text-[#E5B842]" : ""}`}
        />
        <span className="relative z-10">
          {loadingAuth ? t.navAccount : user ? t.navAccount : "Login"}
        </span>
      </Link>
    </nav>
  );
}
