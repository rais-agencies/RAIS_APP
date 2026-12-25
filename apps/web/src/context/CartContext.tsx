import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  CartFulfilmentGroupSummary,
  CartItemView,
  CartSummaryResponse,
  FulfilmentType,
} from "@rais/shared";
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

export interface OptimisticCartProductInput {
  name: string;
  slug: string;
  sku: string;
  fulfilmentType: FulfilmentType;
  imageUrl: string | null;
  packSize: string;
  unit: string;
  weightGrams: number;
  minOrderQty: number;
  unitPricePaise: number;
  pricingTierApplied: "RETAIL" | "WHOLESALE";
  isSampleListing?: boolean;
}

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
  addToCart: (
    productId: string,
    quantity: number,
    openCartDrawer?: boolean,
    optimisticItem?: OptimisticCartProductInput,
  ) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

function recalculateGroup(
  group: CartFulfilmentGroupSummary,
  items: CartItemView[],
): CartFulfilmentGroupSummary {
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalPaise = items.reduce((sum, item) => sum + item.lineTotalPaise, 0);
  const totalWeightGrams = items.reduce(
    (sum, item) => sum + item.weightGrams * item.quantity,
    0,
  );
  return {
    ...group,
    items,
    itemCount,
    subtotalPaise,
    totalWeightGrams,
    deliveryChargePaise: items.length === 0 ? 0 : group.deliveryChargePaise,
  };
}

function applyOptimisticCartMutation(
  snapshot: CartSummaryResponse | null,
  productId: string,
  mode: "add" | "set" | "remove",
  qty: number,
  optimisticMeta?: OptimisticCartProductInput,
  activePin?: string | null,
): CartSummaryResponse | null {
  const baseSnapshot: CartSummaryResponse | null =
    snapshot ??
    (mode === "add" && qty > 0 && optimisticMeta
      ? {
          cartId: null,
          pincode: activePin ?? null,
          deliveryCheck: null,
          packagingGroup: {
            fulfilmentType: "NATIONAL_PACKAGING",
            items: [],
            itemCount: 0,
            subtotalPaise: 0,
            totalWeightGrams: 0,
            eligible: true,
            eligibilityMessage: "Calculating nationwide courier...",
            deliveryChargePaise: 0,
            estimatedDeliveryText: null,
          },
          frozenGroup: {
            fulfilmentType: "LOCAL_FROZEN",
            items: [],
            itemCount: 0,
            subtotalPaise: 0,
            totalWeightGrams: 0,
            eligible: true,
            eligibilityMessage: "Checking 50 km Rayachoty zone...",
            deliveryChargePaise: 0,
            estimatedDeliveryText: null,
          },
          appliedCoupon: null,
          couponError: null,
          totals: {
            itemCount: 0,
            subtotalPaise: 0,
            discountPaise: 0,
            packagingShippingPaise: 0,
            frozenDeliveryPaise: 0,
            shippingPaise: 0,
            taxPaise: 0,
            grandTotalPaise: 0,
            checkoutAllowedAll: true,
            checkoutPackagingOnlyAllowed: true,
          },
        }
      : null);

  if (!baseSnapshot) return null;

  const updateList = (items: CartItemView[]): { next: CartItemView[]; found: boolean } => {
    let found = false;
    const mapped: CartItemView[] = [];
    for (const item of items) {
      if (item.productId !== productId) {
        mapped.push(item);
        continue;
      }
      found = true;
      const targetQty = mode === "add" ? item.quantity + qty : mode === "set" ? qty : 0;
      if (targetQty > 0) {
        mapped.push({
          ...item,
          quantity: targetQty,
          lineTotalPaise: item.unitPricePaise * targetQty,
        });
      }
    }
    return { next: mapped, found };
  };

  const pkgRes = updateList(baseSnapshot.packagingGroup.items);
  const frzRes = updateList(baseSnapshot.frozenGroup.items);
  let pkgItems = pkgRes.next;
  let frzItems = frzRes.next;

  if (!pkgRes.found && !frzRes.found && mode === "add" && qty > 0 && optimisticMeta) {
    const newItem: CartItemView = {
      id: `opt-${productId}`,
      productId,
      sku: optimisticMeta.sku,
      name: optimisticMeta.name,
      slug: optimisticMeta.slug,
      fulfilmentType: optimisticMeta.fulfilmentType,
      imageUrl: optimisticMeta.imageUrl,
      packSize: optimisticMeta.packSize,
      unit: optimisticMeta.unit,
      weightGrams: optimisticMeta.weightGrams,
      minOrderQty: optimisticMeta.minOrderQty,
      quantity: qty,
      unitPricePaise: optimisticMeta.unitPricePaise,
      lineTotalPaise: optimisticMeta.unitPricePaise * qty,
      pricingTierApplied: optimisticMeta.pricingTierApplied,
      availableStock: Math.max(qty, 99),
      isTemporarilyUnavailable: false,
      isSampleListing: optimisticMeta.isSampleListing ?? false,
    };
    if (optimisticMeta.fulfilmentType === "LOCAL_FROZEN") {
      frzItems = [...frzItems, newItem];
    } else {
      pkgItems = [...pkgItems, newItem];
    }
  } else if (!pkgRes.found && !frzRes.found) {
    return baseSnapshot;
  }

  const nextPkg = recalculateGroup(baseSnapshot.packagingGroup, pkgItems);
  const nextFrz = recalculateGroup(baseSnapshot.frozenGroup, frzItems);
  const itemCount = nextPkg.itemCount + nextFrz.itemCount;
  const subtotalPaise = nextPkg.subtotalPaise + nextFrz.subtotalPaise;
  const packagingShippingPaise = nextPkg.items.length === 0 ? 0 : nextPkg.deliveryChargePaise;
  const frozenDeliveryPaise = nextFrz.items.length === 0 ? 0 : nextFrz.deliveryChargePaise;
  const shippingPaise = packagingShippingPaise + frozenDeliveryPaise;
  const discountPaise =
    subtotalPaise === 0
      ? 0
      : Math.min(baseSnapshot.totals.discountPaise, subtotalPaise);
  const grandTotalPaise = Math.max(
    subtotalPaise - discountPaise + shippingPaise + baseSnapshot.totals.taxPaise,
    0,
  );

  return {
    ...baseSnapshot,
    packagingGroup: nextPkg,
    frozenGroup: nextFrz,
    totals: {
      ...baseSnapshot.totals,
      itemCount,
      subtotalPaise,
      discountPaise,
      packagingShippingPaise,
      frozenDeliveryPaise,
      shippingPaise,
      grandTotalPaise,
    },
  };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { activeDelivery } = useDelivery();
  const { user } = useAuth();

  const [cart, setCart] = useState<CartSummaryResponse | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [loadingCart, setLoadingCart] = useState(true);
  const [cartError, setCartError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const cartRef = useRef<CartSummaryResponse | null>(null);
  cartRef.current = cart;
  const lastConfirmedCartRef = useRef<CartSummaryResponse | null>(null);
  const mutationSeqRef = useRef(0);
  const writeQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  const enqueueMutation = useCallback(<T,>(fn: () => Promise<T>): Promise<T> => {
    const run = writeQueueRef.current.then(fn, fn);
    writeQueueRef.current = run.catch(() => undefined);
    return run;
  }, []);

  const activePin = activeDelivery?.pincode ?? null;

  const refreshCart = useCallback(
    async (overrideCoupon?: string) => {
      const seq = ++mutationSeqRef.current;
      setLoadingCart(true);
      setCartError(null);
      try {
        const res = await fetchCart({
          pincode: activePin,
          coupon: overrideCoupon !== undefined ? overrideCoupon : undefined,
        });
        if (seq === mutationSeqRef.current) {
          lastConfirmedCartRef.current = res;
          setCart(res);
          setCouponCode(res.appliedCoupon?.code ?? "");
        }
      } catch (err) {
        if (seq === mutationSeqRef.current) {
          setCartError(err instanceof Error ? err.message : "Failed to load cart");
        }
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
    async (
      productId: string,
      quantity: number,
      openCartDrawer = false,
      optimisticItem?: OptimisticCartProductInput,
    ) => {
      setCartError(null);
      const seq = ++mutationSeqRef.current;
      const optimistic = applyOptimisticCartMutation(
        cartRef.current,
        productId,
        "add",
        quantity,
        optimisticItem,
        activePin,
      );
      if (optimistic) {
        cartRef.current = optimistic;
        setCart(optimistic);
      }
      if (openCartDrawer) {
        setDrawerOpen(true);
      }

      try {
        const res = await enqueueMutation(() =>
          addToCartRequest({
            productId,
            quantity,
            pincode: activePin,
            couponCode: couponCode || undefined,
          }),
        );
        lastConfirmedCartRef.current = res;
        if (seq === mutationSeqRef.current) {
          cartRef.current = res;
          setCart(res);
          setCouponCode(res.appliedCoupon?.code ?? couponCode);
        }
      } catch (err) {
        if (seq === mutationSeqRef.current) {
          const rollback = lastConfirmedCartRef.current;
          cartRef.current = rollback;
          setCart(rollback);
          setCartError(err instanceof Error ? err.message : "Could not add item to cart");
        }
        throw err;
      }
    },
    [activePin, couponCode, enqueueMutation],
  );

  const updateQuantity = useCallback(
    async (productId: string, quantity: number) => {
      setCartError(null);
      const seq = ++mutationSeqRef.current;
      const optimistic = applyOptimisticCartMutation(
        cartRef.current,
        productId,
        "set",
        quantity,
        undefined,
        activePin,
      );
      if (optimistic) {
        cartRef.current = optimistic;
        setCart(optimistic);
      }

      try {
        const res = await enqueueMutation(() =>
          updateCartItemQuantity({
            productId,
            quantity,
            pincode: activePin,
            couponCode: couponCode || undefined,
          }),
        );
        lastConfirmedCartRef.current = res;
        if (seq === mutationSeqRef.current) {
          cartRef.current = res;
          setCart(res);
          setCouponCode(res.appliedCoupon?.code ?? "");
        }
      } catch (err) {
        if (seq === mutationSeqRef.current) {
          const rollback = lastConfirmedCartRef.current;
          cartRef.current = rollback;
          setCart(rollback);
          setCartError(err instanceof Error ? err.message : "Could not update quantity");
        }
        throw err;
      }
    },
    [activePin, couponCode, enqueueMutation],
  );

  const removeItem = useCallback(
    async (productId: string) => {
      setCartError(null);
      const seq = ++mutationSeqRef.current;
      const optimistic = applyOptimisticCartMutation(
        cartRef.current,
        productId,
        "remove",
        0,
        undefined,
        activePin,
      );
      if (optimistic) {
        cartRef.current = optimistic;
        setCart(optimistic);
      }

      try {
        const res = await enqueueMutation(() =>
          removeCartItem({
            productId,
            pincode: activePin,
            couponCode: couponCode || undefined,
          }),
        );
        lastConfirmedCartRef.current = res;
        if (seq === mutationSeqRef.current) {
          cartRef.current = res;
          setCart(res);
          setCouponCode(res.appliedCoupon?.code ?? "");
        }
      } catch (err) {
        if (seq === mutationSeqRef.current) {
          const rollback = lastConfirmedCartRef.current;
          cartRef.current = rollback;
          setCart(rollback);
          setCartError(err instanceof Error ? err.message : "Could not remove item");
        }
        throw err;
      }
    },
    [activePin, couponCode, enqueueMutation],
  );

  const applyCoupon = useCallback(
    async (code: string) => {
      const clean = code.trim().toUpperCase();
      setCartError(null);
      const seq = ++mutationSeqRef.current;
      const res = await enqueueMutation(() =>
        saveCartCouponRequest({
          couponCode: clean,
          pincode: activePin,
        }),
      );
      lastConfirmedCartRef.current = res;
      if (seq === mutationSeqRef.current) {
        cartRef.current = res;
        setCart(res);
        setCouponCode(res.appliedCoupon?.code ?? "");
      }
    },
    [activePin, enqueueMutation],
  );

  const clearCart = useCallback(async () => {
    setCartError(null);
    const prevCoupon = couponCode;
    const seq = ++mutationSeqRef.current;
    setCouponCode("");
    const base = cartRef.current;
    if (base) {
      const cleared: CartSummaryResponse = {
        ...base,
        appliedCoupon: null,
        couponError: null,
        packagingGroup: recalculateGroup(base.packagingGroup, []),
        frozenGroup: recalculateGroup(base.frozenGroup, []),
        totals: {
          ...base.totals,
          itemCount: 0,
          subtotalPaise: 0,
          discountPaise: 0,
          packagingShippingPaise: 0,
          frozenDeliveryPaise: 0,
          shippingPaise: 0,
          taxPaise: 0,
          grandTotalPaise: 0,
        },
      };
      cartRef.current = cleared;
      setCart(cleared);
    }
    try {
      const res = await enqueueMutation(() => clearCartRequest());
      lastConfirmedCartRef.current = res;
      if (seq === mutationSeqRef.current) {
        cartRef.current = res;
        setCart(res);
      }
    } catch (err) {
      if (seq === mutationSeqRef.current) {
        const rollback = lastConfirmedCartRef.current;
        cartRef.current = rollback;
        setCart(rollback);
        setCouponCode(prevCoupon);
        setCartError(err instanceof Error ? err.message : "Could not clear cart");
      }
      throw err;
    }
  }, [couponCode, enqueueMutation]);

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
