import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { useMemo } from "react";
import { useLocation } from "react-router";
import { useCart } from "../context/CartContext";
import { formatPaiseToInr } from "../lib/api";
import { getCartThumbnails } from "../lib/displayFormat";
import { triggerHapticTap } from "../lib/haptics";

export function StickyFloatingCart() {
  const { cart, cartCount, drawerOpen, openDrawer } = useCart();
  const { pathname } = useLocation();

  const hiddenRoute =
    pathname === "/cart" ||
    pathname === "/checkout" ||
    pathname === "/assistant" ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname.startsWith("/products/") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/admin");

  const thumbs = useMemo(() => getCartThumbnails(cart, 2), [cart]);

  const showBar = Boolean(cart && cartCount > 0 && !drawerOpen && !hiddenRoute);
  const grandTotalPaise = cart?.totals.grandTotalPaise ?? 0;

  return (
    <AnimatePresence>
      {showBar && (
        <motion.div
          key="sticky-floating-cart"
          initial={{ y: 28, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 28, opacity: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
          className="pointer-events-none fixed inset-x-3.5 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex justify-center md:hidden print:hidden"
        >
          <button
            type="button"
            onClick={() => {
              triggerHapticTap("medium");
              openDrawer();
            }}
            className="pointer-events-auto tap-spring flex w-full max-w-md items-center justify-between gap-3 rounded-2xl border border-[#E5B842]/35 bg-[#070A11] px-3.5 py-2.5 text-white shadow-[0_12px_30px_rgba(7,10,17,0.38)] cursor-pointer dark:border-[#E5B842]/45"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {thumbs.length > 0 ? (
                <div className="flex -space-x-2 shrink-0">
                  {thumbs.map((src, idx) => (
                    <img
                      key={src + idx}
                      src={src}
                      alt=""
                      width={32}
                      height={32}
                      className="h-8 w-8 rounded-lg border border-white/20 bg-white object-cover"
                    />
                  ))}
                </div>
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E5B842]/20 text-[#E5B842]">
                  <ShoppingBag className="h-4 w-4" />
                </div>
              )}

              <div className="min-w-0 text-left leading-tight">
                <div className="font-mono-tech text-[11px] font-bold text-[#E5B842]">
                  {cartCount} {cartCount === 1 ? "ITEM" : "ITEMS"}
                </div>
                <div className="font-mono-tech text-sm font-extrabold text-white">
                  {formatPaiseToInr(grandTotalPaise)}
                </div>
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#E5B842] px-3 py-1.5 text-xs font-extrabold text-[#070A11]">
              <span>View Cart</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
