import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type {
  AuthUser,
  CustomerAddress,
  PreferredLanguage,
  WholesaleApplicationSummary,
} from "@rais/shared";
import {
  addWishlistItem,
  fetchMyAccount,
  fetchSessionProbe,
  loginUser,
  logoutUser,
  registerUser,
  removeWishlistItem,
} from "../lib/api";

interface AuthContextValue {
  user: AuthUser | null;
  wholesaleApplication: WholesaleApplicationSummary | null;
  addresses: CustomerAddress[];
  wishlistIds: string[];
  loadingAuth: boolean;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  register: (input: {
    fullName: string;
    email?: string;
    phone?: string;
    password: string;
    preferredLanguage?: PreferredLanguage;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [wholesaleApplication, setWholesaleApplication] =
    useState<WholesaleApplicationSummary | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const refreshAccount = useCallback(async () => {
    try {
      const probe = await fetchSessionProbe();
      if (!probe.authenticated) {
        setUser(null);
        setWholesaleApplication(null);
        setAddresses([]);
        setWishlistIds([]);
        return;
      }
      const profile = await fetchMyAccount();
      setUser(profile.user);
      setWholesaleApplication(profile.wholesaleApplication);
      setAddresses(profile.addresses);
      setWishlistIds(profile.wishlistProductIds);
    } catch {
      setUser(null);
      setWholesaleApplication(null);
      setAddresses([]);
      setWishlistIds([]);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    void refreshAccount();
  }, [refreshAccount]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const res = await loginUser({ identifier, password });
      setUser(res.user);
      setWholesaleApplication(res.wholesaleApplication);
      await refreshAccount();
      return res.user;
    },
    [refreshAccount],
  );

  const register = useCallback(
    async (input: {
      fullName: string;
      email?: string;
      phone?: string;
      password: string;
      preferredLanguage?: PreferredLanguage;
    }) => {
      const res = await registerUser(input);
      setUser(res.user);
      setWholesaleApplication(res.wholesaleApplication);
      await refreshAccount();
      return res.user;
    },
    [refreshAccount],
  );

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
    setWholesaleApplication(null);
    setAddresses([]);
    setWishlistIds([]);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) return false;
      const exists = wishlistIds.includes(productId);
      if (exists) {
        await removeWishlistItem(productId);
        setWishlistIds((prev) => prev.filter((id) => id !== productId));
        return false;
      } else {
        await addWishlistItem(productId);
        setWishlistIds((prev) => [productId, ...prev]);
        return true;
      }
    },
    [user, wishlistIds],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        wholesaleApplication,
        addresses,
        wishlistIds,
        loadingAuth,
        login,
        register,
        logout,
        refreshAccount,
        toggleWishlist,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
