import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { CartSummaryResponse } from "@rais/shared";
import {
  addToCartRequest,
  clearCartRequest,
  fetchCart,
  removeCartItem,
  saveCartCouponRequest,
  updateCartItemQuantity,
} from "../lib/api";
import { useAuth } from "./AuthContext";
import { useDelivery } from "./DeliveryContext";

interface CartContextValue {
  cart: CartSummaryResponse | null;
  cartCount: number;
  couponCode: string;
  loadingCart: boolean;
  cartError: string | null;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  refreshCart: (overrideCoupon?: string) => Promise<void>;
  addToCart: (productId: string, quantity: number, openCartDrawer?: boolean) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { activeDelivery } = useDelivery();
  const { user } = useAuth();

  const [cart, setCart] = useState<CartSummaryResponse | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [loadingCart, setLoadingCart] = useState(true);
  const [cartError, setCartError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activePin = activeDelivery?.pincode ?? null;

  const refreshCart = useCallback(
    async (overrideCoupon?: string) => {
      setLoadingCart(true);
      setCartError(null);
      try {
        const res = await fetchCart({
          pincode: activePin,
          coupon: overrideCoupon !== undefined ? overrideCoupon : undefined,
        });
        setCart(res);
        setCouponCode(res.appliedCoupon?.code ?? "");
      } catch (err) {
        setCartError(err instanceof Error ? err.message : "Failed to load cart");
      } finally {
        setLoadingCart(false);
      }
    },
    [activePin],
  );

  useEffect(() => {
    void refreshCart();
  }, [refreshCart, user?.id, user?.wholesaleApproved]);

  const addToCart = useCallback(
    async (productId: string, quantity: number, openCartDrawer = false) => {
      setCartError(null);
      const res = await addToCartRequest({
        productId,
        quantity,
        pincode: activePin,
        couponCode: couponCode || undefined,
      });
      setCart(res);
      setCouponCode(res.appliedCoupon?.code ?? couponCode);
      if (openCartDrawer) {
        setDrawerOpen(true);
      }
    },
    [activePin, couponCode],
  );

  const updateQuantity = useCallback(
    async (productId: string, quantity: number) => {
      setCartError(null);
      const res = await updateCartItemQuantity({
        productId,
        quantity,
        pincode: activePin,
        couponCode: couponCode || undefined,
      });
      setCart(res);
      setCouponCode(res.appliedCoupon?.code ?? "");
    },
    [activePin, couponCode],
  );

  const removeItem = useCallback(
    async (productId: string) => {
      setCartError(null);
      const res = await removeCartItem({
        productId,
        pincode: activePin,
        couponCode: couponCode || undefined,
      });
      setCart(res);
      setCouponCode(res.appliedCoupon?.code ?? "");
    },
    [activePin, couponCode],
  );

  const applyCoupon = useCallback(
    async (code: string) => {
      const clean = code.trim().toUpperCase();
      setCartError(null);
      const res = await saveCartCouponRequest({
        couponCode: clean,
        pincode: activePin,
      });
      setCart(res);
      setCouponCode(res.appliedCoupon?.code ?? "");
    },
    [activePin],
  );

  const clearCart = useCallback(async () => {
    setCartError(null);
    setCouponCode("");
    const res = await clearCartRequest();
    setCart(res);
  }, []);

  return (
    <CartContext.Provider
      value={{
        cart,
        cartCount: cart?.totals.itemCount ?? 0,
        couponCode,
        loadingCart,
        cartError,
        drawerOpen,
        openDrawer: () => setDrawerOpen(true),
        closeDrawer: () => setDrawerOpen(false),
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
        applyCoupon,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used inside CartProvider");
  }
  return ctx;
}
