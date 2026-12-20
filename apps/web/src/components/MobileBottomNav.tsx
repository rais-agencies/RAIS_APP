import { NavLink } from "react-router";
import { Grid2X2, Heart, Home, ShoppingBag, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export function MobileBottomNav() {
  const { user, wishlistIds } = useAuth();
  const { cartCount, openDrawer } = useCart();

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition ${
      isActive ? "text-[#070A11]" : "text-[#737373]"
    }`;

  return (
    <nav
      aria-label="Mobile app navigation"
      className="fixed inset-x-0 bottom-0 z-40 flex items-center border-t border-[#E6E5E1] bg-white/95 backdrop-blur-md md:hidden"
    >
      <NavLink to="/" end className={itemClass}>
        {({ isActive }) => (
          <>
            <Home
              className={`h-5 w-5 ${isActive ? "text-[#C59824]" : "text-[#737373]"}`}
            />
            <span>Home</span>
          </>
        )}
      </NavLink>

      <NavLink to="/catalog" className={itemClass}>
        {({ isActive }) => (
          <>
            <Grid2X2
              className={`h-5 w-5 ${isActive ? "text-[#C59824]" : "text-[#737373]"}`}
            />
            <span>Categories</span>
          </>
        )}
      </NavLink>

      <NavLink
        to={user ? "/account#wishlist" : "/login?next=/account"}
        className={itemClass}
      >
        <div className="relative">
          <Heart className="h-5 w-5 text-[#737373]" />
          {wishlistIds.length > 0 && (
            <span className="absolute -right-2 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#070A11] px-1 text-[9px] font-bold text-[#E5B842]">
              {wishlistIds.length}
            </span>
          )}
        </div>
        <span>Wishlist</span>
      </NavLink>

      <NavLink to={user ? "/account" : "/login"} className={itemClass}>
        {({ isActive }) => (
          <>
            <User
              className={`h-5 w-5 ${isActive ? "text-[#C59824]" : "text-[#737373]"}`}
            />
            <span>{user ? "Account" : "Login"}</span>
          </>
        )}
      </NavLink>

      <button
        type="button"
        onClick={openDrawer}
        aria-label={`Open shopping cart (${cartCount} items)`}
        className="flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold text-[#171717]"
      >
        <div className="relative">
          <ShoppingBag className="h-5 w-5 text-[#070A11]" />
          <span className="absolute -right-2 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#E5B842] px-1 text-[9px] font-extrabold text-[#070A11]">
            {cartCount}
          </span>
        </div>
        <span>Cart</span>
      </button>
    </nav>
  );
}
