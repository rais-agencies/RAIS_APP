import { Suspense, lazy, useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router";
import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Layout } from "./components/Layout";
import { RouteFallbackSkeleton } from "./components/Skeletons";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { DeliveryProvider } from "./context/DeliveryContext";
import { ThemeLanguageProvider } from "./context/ThemeLanguageContext";
import { HomePage } from "./pages/HomePage";

const CatalogPage = lazy(() =>
  import("./pages/CatalogPage").then((m) => ({ default: m.CatalogPage })),
);
const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const SearchPage = lazy(() =>
  import("./pages/SearchPage").then((m) => ({ default: m.SearchPage })),
);

const AccountPage = lazy(() =>
  import("./pages/AccountPage").then((m) => ({ default: m.AccountPage })),
);
const AiAssistantPage = lazy(() =>
  import("./pages/AiAssistantPage").then((m) => ({ default: m.AiAssistantPage })),
);
const CartPage = lazy(() =>
  import("./pages/CartPage").then((m) => ({ default: m.CartPage })),
);
const CheckoutPage = lazy(() =>
  import("./pages/CheckoutPage").then((m) => ({ default: m.CheckoutPage })),
);
const OrderDetailPage = lazy(() =>
  import("./pages/OrderDetailPage").then((m) => ({
    default: m.OrderDetailPage,
  })),
);
const OrderInvoicePage = lazy(() =>
  import("./pages/OrderInvoicePage").then((m) => ({
    default: m.OrderInvoicePage,
  })),
);
const OrdersPage = lazy(() =>
  import("./pages/OrdersPage").then((m) => ({ default: m.OrdersPage })),
);
const ProductDetailPage = lazy(() =>
  import("./pages/ProductDetailPage").then((m) => ({
    default: m.ProductDetailPage,
  })),
);
const WholesalePage = lazy(() =>
  import("./pages/WholesalePage").then((m) => ({ default: m.WholesalePage })),
);
const PrivacyPolicyPage = lazy(() =>
  import("./pages/PrivacyPolicyPage").then((m) => ({
    default: m.PrivacyPolicyPage,
  })),
);
const TermsPage = lazy(() =>
  import("./pages/TermsPage").then((m) => ({ default: m.TermsPage })),
);
const DeleteAccountPage = lazy(() =>
  import("./pages/DeleteAccountPage").then((m) => ({
    default: m.DeleteAccountPage,
  })),
);
const AdminCatalogMetaPage = lazy(() =>
  import("./pages/AdminCatalogMetaPage").then((m) => ({
    default: m.AdminCatalogMetaPage,
  })),
);
const AdminCustomersPage = lazy(() =>
  import("./pages/AdminCustomersPage").then((m) => ({
    default: m.AdminCustomersPage,
  })),
);
const AdminDashboardPage = lazy(() =>
  import("./pages/AdminDashboardPage").then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdminOrdersPage = lazy(() =>
  import("./pages/AdminOrdersPage").then((m) => ({
    default: m.AdminOrdersPage,
  })),
);
const AdminProductsPage = lazy(() =>
  import("./pages/AdminProductsPage").then((m) => ({
    default: m.AdminProductsPage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import("./pages/AdminSettingsPage").then((m) => ({
    default: m.AdminSettingsPage,
  })),
);

function RouteLoadingFallback() {
  return <RouteFallbackSkeleton />;
}

function NativeBackButtonBridge() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listenerPromise = CapApp.addListener("backButton", ({ canGoBack }) => {
      const closeEvent = new CustomEvent("rais:close-overlay", { cancelable: true });
      const unhandled = window.dispatchEvent(closeEvent);
      if (!unhandled) {
        return;
      }
      if (canGoBack && location.pathname !== "/") {
        navigate(-1);
        return;
      }
      if (location.pathname !== "/") {
        navigate("/", { replace: true });
        return;
      }
      void CapApp.exitApp();
    });
    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, [navigate, location.pathname]);

  return null;
}

function IdleRoutePrefetch() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const timer = window.setTimeout(() => {
      void import("./pages/CatalogPage");
      void import("./pages/AiAssistantPage");
      void import("./pages/CartPage");
      void import("./pages/AccountPage");
      void import("./pages/ProductDetailPage");
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}

export function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeLanguageProvider>
          <DeliveryProvider>
            <AuthProvider>
              <CartProvider>
                <BrowserRouter>
                  <NativeBackButtonBridge />
                  <IdleRoutePrefetch />
                  <Layout>
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/catalog" element={<CatalogPage />} />
                      <Route path="/categories/:slug" element={<CatalogPage />} />
                      <Route
                        path="/products/:slug"
                        element={<ProductDetailPage />}
                      />
                      <Route path="/search" element={<SearchPage />} />
                      <Route path="/assistant" element={<AiAssistantPage />} />
                      <Route path="/ai" element={<Navigate to="/assistant" replace />} />
                      <Route path="/cart" element={<CartPage />} />
                      <Route path="/checkout" element={<CheckoutPage />} />
                      <Route path="/orders" element={<OrdersPage />} />
                      <Route path="/orders/:id" element={<OrderDetailPage />} />
                      <Route path="/orders/:id/invoice" element={<OrderInvoicePage />} />
                      <Route path="/login" element={<LoginPage />} />
                      <Route path="/register" element={<LoginPage />} />
                      <Route path="/account" element={<AccountPage />} />
                      <Route path="/wholesale" element={<WholesalePage />} />
                      <Route path="/privacy" element={<PrivacyPolicyPage />} />
                      <Route path="/terms" element={<TermsPage />} />
                      <Route path="/delete-account" element={<DeleteAccountPage />} />
                      <Route path="/admin" element={<AdminDashboardPage />} />
                      <Route
                        path="/admin/products"
                        element={<AdminProductsPage />}
                      />
                      <Route path="/admin/orders" element={<AdminOrdersPage />} />
                      <Route
                        path="/admin/customers"
                        element={<AdminCustomersPage />}
                      />
                      <Route
                        path="/admin/wholesale"
                        element={<AdminCustomersPage defaultTab="wholesale" />}
                      />
                      <Route
                        path="/admin/catalog"
                        element={<AdminCatalogMetaPage />}
                      />
                      <Route
                        path="/admin/settings"
                        element={<AdminSettingsPage />}
                      />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </Suspense>
                </Layout>
              </BrowserRouter>
            </CartProvider>
          </AuthProvider>
        </DeliveryProvider>
      </ThemeLanguageProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

export default App;
