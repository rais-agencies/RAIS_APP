import type {
  AccountProfileResponse,
  AdminCouponRecord,
  AdminCustomerRecord,
  AdminDashboardSummary,
  AdminDeliveryConfig,
  AdminProductRecord,
  AssistantChatResponse,
  AuthUser,
  BillSettingsConfig,
  BusinessType,
  CartSummaryResponse,
  CatalogAvailabilityFilter,
  CatalogPageResponse,
  CatalogPreviewItem,
  CatalogSortOption,
  CatalogTagFilter,
  CategorySummary,
  CustomerAddress,
  CustomerLedgerSummary,
  CustomerPriceGroup,
  DeliveryCheckResult,
  FulfilmentType,
  OrderDetail,
  OrderInvoiceData,
  OrderReturnRequestItem,
  OrderSummary,
  PersonalizedStorefrontResponse,
  PincodeQuickOption,
  PreferredLanguage,
  ProductDetail,
  PromotionCampaign,
  SearchSuggestionsResponse,
  StorefrontHomeResponse,
  StorefrontSettingsConfig,
  UserNotificationItem,
  WholesaleApplicationSummary,
} from "@rais/shared";

interface ApiSuccess<T> {
  ok: true;
  data: T;
}

interface ApiFailure {
  ok: false;
  error: string;
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  environment: string;
  database: {
    connected: boolean;
    tableCount?: number;
  };
  timestamp?: string;
}

export interface CatalogFilterInput {
  q?: string;
  fulfilment?: FulfilmentType | "ALL";
  category?: string;
  brand?: string;
  tag?: CatalogTagFilter;
  availability?: CatalogAvailabilityFilter;
  minPrice?: number;
  maxPrice?: number;
  deliverableOnly?: boolean;
  pincode?: string;
  sort?: CatalogSortOption;
  page?: number;
  limit?: number;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");
const DEFAULT_NATIVE_PROD_API = "https://rais-agencies-api.rais-api.workers.dev";
const MOBILE_SESSION_KEY = "rais_mobile_session_token";
const MOBILE_CART_KEY = "rais_mobile_cart_token";
const NATIVE_API_BASE_KEY = "rais_native_api_base";

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function getConfiguredApiBase(): string {
  if (typeof window !== "undefined") {
    if (isNativeApp()) {
      const saved = window.localStorage.getItem(NATIVE_API_BASE_KEY)?.trim();
      if (saved) return saved.replace(/\/+$/, "");
      return API_BASE || DEFAULT_NATIVE_PROD_API;
    }
    if (
      !API_BASE &&
      (window.location.hostname === "rais-store.pages.dev" ||
        window.location.hostname.endsWith(".rais-store.pages.dev"))
    ) {
      return DEFAULT_NATIVE_PROD_API;
    }
  }
  return API_BASE;
}

export function setNativeApiBase(url: string): void {
  if (typeof window === "undefined") return;
  const cleaned = url.trim().replace(/\/+$/, "");
  if (cleaned) {
    window.localStorage.setItem(NATIVE_API_BASE_KEY, cleaned);
  } else {
    window.localStorage.removeItem(NATIVE_API_BASE_KEY);
  }
}

function isCrossOriginNativeMode(): boolean {
  return getConfiguredApiBase().length > 0 || isNativeApp();
}

export function resolveApiUrl(url: string): string {
  const base = getConfiguredApiBase();
  if (base && url.startsWith("/")) {
    return `${base}${url}`;
  }
  return url;
}

function getMobileAuthHeaders(): Record<string, string> {
  if (!isCrossOriginNativeMode() || typeof window === "undefined") {
    return {};
  }
  const headers: Record<string, string> = {};
  const ses = window.localStorage.getItem(MOBILE_SESSION_KEY);
  const cart = window.localStorage.getItem(MOBILE_CART_KEY);
  if (ses) headers.Authorization = `Bearer ${ses}`;
  if (cart) headers["X-Cart-Token"] = cart;
  return headers;
}

async function requestJson<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort(), 12000);
  const externalSignal = options?.signal;
  const onExternalAbort = () => timeoutController.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      timeoutController.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  let response: Response;
  try {
    response = await fetch(resolveApiUrl(url), {
      credentials: "include",
      ...options,
      signal: timeoutController.signal,
      headers: {
        Accept: "application/json",
        ...getMobileAuthHeaders(),
        ...(options?.body ? { "Content-Type": "application/json" } : {}),
        ...(options?.headers ?? {}),
      },
    });
  } catch (err) {
    if (externalSignal?.aborted) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(
        "Request timed out while contacting the RAIS Store server. Please check your connection and try again.",
      );
    }
    throw new Error(
      "Unable to reach the RAIS Store server. Please check your internet connection and retry.",
    );
  } finally {
    window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }

  if (isCrossOriginNativeMode() && typeof window !== "undefined") {
    const cartHdr = response.headers.get("X-Cart-Token");
    if (cartHdr) {
      window.localStorage.setItem(MOBILE_CART_KEY, cartHdr);
    }
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error(
      `Unexpected server response (${response.status}). Please confirm the store API connection.`,
    );
  }

  const payload = (await response.json()) as ApiSuccess<T> | ApiFailure;
  if (!response.ok || !payload.ok) {
    const message =
      "error" in payload ? payload.error : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload.data;
}

function buildCatalogSearchParams(params: CatalogFilterInput): string {
  const search = new URLSearchParams();
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  if (params.fulfilment && params.fulfilment !== "ALL") {
    search.set("fulfilment", params.fulfilment);
  }
  if (params.category) search.set("category", params.category);
  if (params.brand) search.set("brand", params.brand);
  if (params.tag && params.tag !== "all") search.set("tag", params.tag);
  if (params.availability && params.availability !== "all") {
    search.set("availability", params.availability);
  }
  if (params.minPrice !== undefined && !Number.isNaN(params.minPrice)) {
    search.set("minPrice", String(params.minPrice));
  }
  if (params.maxPrice !== undefined && !Number.isNaN(params.maxPrice)) {
    search.set("maxPrice", String(params.maxPrice));
  }
  if (params.deliverableOnly) {
    search.set("deliverableOnly", "true");
  }
  if (params.pincode && /^[1-9][0-9]{5}$/.test(params.pincode.trim())) {
    search.set("pincode", params.pincode.trim());
  }
  if (params.sort) search.set("sort", params.sort);
  if (params.page && params.page > 1) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  return search.toString();
}

export function fetchStorefrontHome(): Promise<StorefrontHomeResponse> {
  return requestJson<StorefrontHomeResponse>("/api/v1/storefront/home");
}

export function fetchCatalogProducts(
  params: CatalogFilterInput,
  signal?: AbortSignal,
): Promise<CatalogPageResponse> {
  const qs = buildCatalogSearchParams(params);
  return requestJson<CatalogPageResponse>(
    `/api/v1/catalog/products${qs ? `?${qs}` : ""}`,
    { signal },
  );
}

export function fetchCategoryPage(
  slug: string,
  params: Omit<CatalogFilterInput, "category" | "fulfilment">,
  signal?: AbortSignal,
): Promise<{ category: CategorySummary } & CatalogPageResponse> {
  const qs = buildCatalogSearchParams(params);
  return requestJson<{ category: CategorySummary } & CatalogPageResponse>(
    `/api/v1/catalog/categories/${encodeURIComponent(slug)}${qs ? `?${qs}` : ""}`,
    { signal },
  );
}

export function fetchProductDetail(
  slug: string,
  signal?: AbortSignal,
): Promise<ProductDetail> {
  return requestJson<ProductDetail>(
    `/api/v1/catalog/products/${encodeURIComponent(slug)}`,
    { signal },
  );
}

export function fetchSearchSuggestions(
  q: string,
  signal?: AbortSignal,
): Promise<SearchSuggestionsResponse> {
  const search = new URLSearchParams({ q: q.trim() });
  return requestJson<SearchSuggestionsResponse>(
    `/api/v1/catalog/suggestions?${search.toString()}`,
    { signal },
  );
}

export function fetchCatalogPreview(params: {
  q?: string;
  fulfilment?: FulfilmentType | "ALL";
  category?: string;
}): Promise<{ items: CatalogPreviewItem[]; count: number; pricingScope: string }> {
  const search = new URLSearchParams();
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  if (params.fulfilment) search.set("fulfilment", params.fulfilment);
  if (params.category) search.set("category", params.category);

  return requestJson(`/api/v1/catalog/preview?${search.toString()}`);
}

export function checkDeliveryPincode(
  pincode: string,
): Promise<DeliveryCheckResult> {
  const search = new URLSearchParams({ pincode: pincode.trim() });
  return requestJson<DeliveryCheckResult>(
    `/api/v1/delivery/check?${search.toString()}`,
  );
}

export function fetchVerifiedPincodes(): Promise<{
  items: PincodeQuickOption[];
}> {
  return requestJson<{ items: PincodeQuickOption[] }>(
    "/api/v1/delivery/pincodes",
  );
}

export async function fetchApiHealth(): Promise<HealthResponse> {
  const response = await fetch(resolveApiUrl("/api/v1/health"), {
    headers: { Accept: "application/json" },
  });
  return (await response.json()) as HealthResponse;
}

// --- Stage 3 Auth, Account, Wholesale & Admin APIs ---

export interface AuthSessionPayload {
  user: AuthUser;
  wholesaleApplication: WholesaleApplicationSummary | null;
  sessionToken: string;
}

function storeMobileSessionToken(token: string | null) {
  if (!isCrossOriginNativeMode() || typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(MOBILE_SESSION_KEY, token);
  } else {
    window.localStorage.removeItem(MOBILE_SESSION_KEY);
  }
}

export async function registerUser(input: {
  fullName: string;
  email?: string;
  phone?: string;
  password: string;
  preferredLanguage?: PreferredLanguage;
}): Promise<AuthSessionPayload> {
  const res = await requestJson<AuthSessionPayload>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
  storeMobileSessionToken(res.sessionToken);
  return res;
}

export async function loginUser(input: {
  identifier: string;
  password: string;
}): Promise<AuthSessionPayload> {
  const res = await requestJson<AuthSessionPayload>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  storeMobileSessionToken(res.sessionToken);
  return res;
}

export async function logoutUser(): Promise<{ loggedOut: boolean }> {
  try {
    return await requestJson<{ loggedOut: boolean }>("/api/v1/auth/logout", {
      method: "POST",
    });
  } finally {
    storeMobileSessionToken(null);
  }
}

export function fetchMyAccount(): Promise<AccountProfileResponse> {
  return requestJson<AccountProfileResponse>("/api/v1/me");
}

export function updateMyProfile(input: {
  fullName: string;
  preferredLanguage?: PreferredLanguage;
  themeMode?: "light" | "dark";
  notifOrders?: boolean;
  notifOffers?: boolean;
}): Promise<{ fullName: string; preferredLanguage: PreferredLanguage }> {
  return requestJson("/api/v1/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function addCustomerAddress(input: {
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}): Promise<CustomerAddress> {
  return requestJson<CustomerAddress>("/api/v1/me/addresses", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function setDefaultCustomerAddress(
  id: string,
): Promise<{ updated: boolean }> {
  return requestJson(`/api/v1/me/addresses/${encodeURIComponent(id)}/default`, {
    method: "POST",
  });
}

export function deleteCustomerAddress(
  id: string,
): Promise<{ deleted: boolean }> {
  return requestJson(`/api/v1/me/addresses/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function fetchMyWishlistProducts(): Promise<{
  items: CatalogPreviewItem[];
}> {
  return requestJson("/api/v1/me/wishlist");
}

export function addWishlistItem(
  productId: string,
): Promise<{ saved: boolean; productId: string }> {
  return requestJson(`/api/v1/me/wishlist/${encodeURIComponent(productId)}`, {
    method: "POST",
  });
}

export function removeWishlistItem(
  productId: string,
): Promise<{ saved: boolean; productId: string }> {
  return requestJson(`/api/v1/me/wishlist/${encodeURIComponent(productId)}`, {
    method: "DELETE",
  });
}

export function submitAccountDeletionRequest(
  reason?: string,
): Promise<{ requestId: string; status: string; message: string }> {
  return requestJson("/api/v1/me/deletion-request", {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function submitWholesaleApplication(input: {
  businessName: string;
  contactPerson: string;
  mobile: string;
  email?: string;
  businessType: BusinessType;
  businessAddress: string;
  pincode: string;
  gstNumber?: string;
  verificationNotes?: string;
}): Promise<{ application: WholesaleApplicationSummary }> {
  return requestJson("/api/v1/wholesale/apply", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchAdminWholesaleApplications(
  status?: string,
): Promise<{ applications: WholesaleApplicationSummary[] }> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return requestJson(`/api/v1/admin/wholesale/applications${qs}`);
}

export function decideWholesaleApplication(
  applicationId: string,
  input: { action: "APPROVE" | "REJECT" | "SUSPEND"; reason?: string },
): Promise<{
  applicationId: string;
  userId: string;
  status: string;
  accountType: string;
}> {
  return requestJson(
    `/api/v1/admin/wholesale/applications/${encodeURIComponent(applicationId)}/decision`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export interface AuditLogEntry {
  id: string;
  actor_user_id: string | null;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  before_json: string | null;
  after_json: string | null;
  created_at: string;
}

export function fetchAdminAuditLogs(
  limit = 25,
): Promise<{ logs: AuditLogEntry[] }> {
  return requestJson(`/api/v1/admin/audit-logs?limit=${limit}`);
}

export function fetchSessionProbe(): Promise<{
  authenticated: boolean;
  user: AuthUser | null;
}> {
  return requestJson("/api/v1/auth/session");
}

// --- Stage 4 Cart, Checkout, Orders & Payments ---

export function fetchCart(params?: {
  pincode?: string | null;
  coupon?: string | null;
  packagingOnly?: boolean;
}): Promise<CartSummaryResponse> {
  const search = new URLSearchParams();
  if (params?.pincode) search.set("pincode", params.pincode);
  if (params?.coupon) search.set("coupon", params.coupon);
  if (params?.packagingOnly) search.set("packagingOnly", "1");
  const qs = search.toString();
  return requestJson<CartSummaryResponse>(`/api/v1/cart${qs ? `?${qs}` : ""}`);
}

export function addToCartRequest(input: {
  productId: string;
  quantity: number;
  pincode?: string | null;
  couponCode?: string | null;
}): Promise<CartSummaryResponse> {
  return requestJson<CartSummaryResponse>("/api/v1/cart/items", {
    method: "POST",
    body: JSON.stringify({
      productId: input.productId,
      quantity: input.quantity,
      pincode: input.pincode ?? undefined,
      couponCode: input.couponCode ?? undefined,
    }),
  });
}

export function updateCartItemQuantity(input: {
  productId: string;
  quantity: number;
  pincode?: string | null;
  couponCode?: string | null;
}): Promise<CartSummaryResponse> {
  return requestJson<CartSummaryResponse>(
    `/api/v1/cart/items/${encodeURIComponent(input.productId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        quantity: input.quantity,
        pincode: input.pincode ?? undefined,
        couponCode: input.couponCode ?? undefined,
      }),
    },
  );
}

export function removeCartItem(input: {
  productId: string;
  pincode?: string | null;
  couponCode?: string | null;
}): Promise<CartSummaryResponse> {
  const search = new URLSearchParams();
  if (input.pincode) search.set("pincode", input.pincode);
  if (input.couponCode) search.set("coupon", input.couponCode);
  const qs = search.toString();
  return requestJson<CartSummaryResponse>(
    `/api/v1/cart/items/${encodeURIComponent(input.productId)}${qs ? `?${qs}` : ""}`,
    { method: "DELETE" },
  );
}

export function clearCartRequest(): Promise<CartSummaryResponse> {
  return requestJson<CartSummaryResponse>("/api/v1/cart", { method: "DELETE" });
}

export function saveCartCouponRequest(input: {
  couponCode: string;
  pincode?: string | null;
  packagingOnly?: boolean;
}): Promise<CartSummaryResponse> {
  return requestJson<CartSummaryResponse>("/api/v1/cart/coupon", {
    method: "PUT",
    body: JSON.stringify({
      couponCode: input.couponCode,
      pincode: input.pincode ?? undefined,
      packagingOnly: input.packagingOnly,
    }),
  });
}

export interface PaymentMethodConfig {
  id: "COD" | "MANUAL_TEST" | "RAZORPAY" | "CASHFREE";
  label: string;
  description: string;
  enabled: boolean;
  mode: "LIVE" | "TEST" | "UNCONFIGURED";
}

export function fetchPaymentConfig(): Promise<{
  methods: PaymentMethodConfig[];
}> {
  return requestJson("/api/v1/payments/config");
}

export function placeOrderRequest(input: {
  addressId?: string;
  inlineAddress?: {
    label?: string;
    recipientName: string;
    phone: string;
    line1: string;
    line2?: string;
    landmark?: string;
    city: string;
    district: string;
    state: string;
    pincode: string;
  };
  paymentMethod: "COD" | "MANUAL_TEST";
  couponCode?: string;
  notes?: string;
  checkoutPackagingOnly?: boolean;
  idempotencyKey: string;
}): Promise<{ order: OrderDetail; deduplicated: boolean }> {
  return requestJson("/api/v1/orders", {
    method: "POST",
    headers: {
      "Idempotency-Key": input.idempotencyKey,
    },
    body: JSON.stringify(input),
  });
}

export function fetchOrdersList(): Promise<{ orders: OrderSummary[] }> {
  return requestJson("/api/v1/orders");
}

export function fetchOrderDetail(orderId: string): Promise<OrderDetail> {
  return requestJson(`/api/v1/orders/${encodeURIComponent(orderId)}`);
}

export function reorderOrderRequest(orderId: string): Promise<{
  addedCount: number;
  skippedItems: Array<{ productName: string; reason: string }>;
}> {
  return requestJson(`/api/v1/orders/${encodeURIComponent(orderId)}/reorder`, {
    method: "POST",
  });
}

// --- Stage 5 Admin Dashboard, Catalog, Orders, Customers & Settings ---

export interface AdminCategoryItem {
  id: string;
  name: string;
  slug: string;
  fulfilmentType: "NATIONAL_PACKAGING" | "LOCAL_FROZEN" | "MIXED";
  description: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
}

export interface AdminBrandItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isFeatured: boolean;
  isActive: boolean;
  productCount: number;
}

export interface AdminOrderListItem {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  customerTier: "RETAIL" | "WHOLESALE";
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  taxPaise: number;
  totalPaise: number;
  couponCode: string | null;
  itemCount: number;
  fulfilmentTypes: FulfilmentType[];
  createdAt: string;
}

export interface AdminProductUpsertInput {
  sku: string;
  name: string;
  slug?: string;
  categoryId: string;
  brandId?: string | null;
  fulfilmentType: FulfilmentType;
  shortDescription?: string;
  description?: string;
  specificationsJson?: string;
  packSize: string;
  unit: string;
  weightGrams: number;
  cartonQuantity?: number | null;
  minOrderQty?: number;
  isFeatured?: boolean;
  isBestSeller?: boolean;
  isDealOfDay?: boolean;
  isNewArrival?: boolean;
  isTemporarilyUnavailable?: boolean;
  isActive?: boolean;
  isSamplePlaceholder?: boolean;
  retailPriceInr?: number | null;
  retailPromoInr?: number | null;
  wholesalePriceInr?: number | null;
  wholesalePromoInr?: number | null;
  stockQty?: number;
  lowStockThreshold?: number;
  imageUrls?: string[];
}

export function fetchAdminDashboard(): Promise<AdminDashboardSummary> {
  return requestJson<AdminDashboardSummary>("/api/v1/admin/dashboard");
}

export function fetchAdminProducts(params?: {
  q?: string;
  fulfilment?: string;
  status?: string;
  tag?: string;
}): Promise<{ products: AdminProductRecord[] }> {
  const search = new URLSearchParams();
  if (params?.q) search.set("q", params.q);
  if (params?.fulfilment && params.fulfilment !== "ALL") {
    search.set("fulfilment", params.fulfilment);
  }
  if (params?.status && params.status !== "all") {
    search.set("status", params.status);
  }
  if (params?.tag && params.tag !== "all") {
    search.set("tag", params.tag);
  }
  const qs = search.toString();
  return requestJson(`/api/v1/admin/products${qs ? `?${qs}` : ""}`);
}

export function createAdminProduct(
  input: AdminProductUpsertInput,
): Promise<{ id: string; slug: string }> {
  return requestJson("/api/v1/admin/products", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateAdminProduct(
  productId: string,
  input: AdminProductUpsertInput,
): Promise<{ id: string; updated: boolean }> {
  return requestJson(`/api/v1/admin/products/${encodeURIComponent(productId)}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function quickPatchAdminProduct(
  productId: string,
  input: {
    retailPriceInr?: number | null;
    retailPromoInr?: number | null;
    wholesalePriceInr?: number | null;
    stockQty?: number;
    isActive?: boolean;
    isTemporarilyUnavailable?: boolean;
    isFeatured?: boolean;
    isBestSeller?: boolean;
    isDealOfDay?: boolean;
  },
): Promise<{ id: string; updated: boolean }> {
  return requestJson(
    `/api/v1/admin/products/${encodeURIComponent(productId)}/quick`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function importAdminProductsCsv(csvText: string): Promise<{
  importedCount: number;
  errors: string[];
}> {
  return requestJson("/api/v1/admin/products/import-csv", {
    method: "POST",
    body: JSON.stringify({ csvText }),
  });
}

export function fetchAdminCategories(): Promise<{
  categories: AdminCategoryItem[];
}> {
  return requestJson("/api/v1/admin/categories");
}

export function saveAdminCategory(input: {
  id?: string;
  name: string;
  slug?: string;
  fulfilmentType: "NATIONAL_PACKAGING" | "LOCAL_FROZEN" | "MIXED";
  description?: string;
  imageUrl?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<{ id: string; slug: string }> {
  return requestJson("/api/v1/admin/categories", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchAdminBrands(): Promise<{ brands: AdminBrandItem[] }> {
  return requestJson("/api/v1/admin/brands");
}

export function saveAdminBrand(input: {
  id?: string;
  name: string;
  slug?: string;
  description?: string;
  isFeatured?: boolean;
  isActive?: boolean;
}): Promise<{ id: string; slug: string }> {
  return requestJson("/api/v1/admin/brands", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchAdminOrders(params?: {
  status?: string;
  paymentStatus?: string;
  tier?: string;
  q?: string;
}): Promise<{ orders: AdminOrderListItem[] }> {
  const search = new URLSearchParams();
  if (params?.status && params.status !== "ALL") search.set("status", params.status);
  if (params?.paymentStatus && params.paymentStatus !== "ALL") {
    search.set("paymentStatus", params.paymentStatus);
  }
  if (params?.tier && params.tier !== "ALL") search.set("tier", params.tier);
  if (params?.q) search.set("q", params.q);
  const qs = search.toString();
  return requestJson(`/api/v1/admin/orders${qs ? `?${qs}` : ""}`);
}

export function fetchAdminOrderDetail(orderId: string): Promise<OrderDetail> {
  return requestJson(`/api/v1/admin/orders/${encodeURIComponent(orderId)}`);
}

export function updateAdminOrderStatus(
  orderId: string,
  input: { status: string; notes?: string; restoreInventory?: boolean },
): Promise<{ id: string; status: string }> {
  return requestJson(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function updateAdminOrderPayment(
  orderId: string,
  input: { paymentStatus: string; referenceNote?: string },
): Promise<{ id: string; paymentStatus: string }> {
  return requestJson(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/payment`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function updateAdminPackagingFulfilment(
  fulfilmentId: string,
  input: {
    status: string;
    courierName?: string;
    awbNumber?: string;
    trackingUrl?: string;
  },
): Promise<{ id: string; status: string }> {
  return requestJson(
    `/api/v1/admin/fulfilments/${encodeURIComponent(fulfilmentId)}/packaging`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function updateAdminFrozenFulfilment(
  fulfilmentId: string,
  input: {
    status: string;
    deliverySlot?: string;
    driverName?: string;
    driverPhone?: string;
  },
): Promise<{ id: string; status: string }> {
  return requestJson(
    `/api/v1/admin/fulfilments/${encodeURIComponent(fulfilmentId)}/frozen`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function fetchAdminCustomers(): Promise<{
  customers: AdminCustomerRecord[];
}> {
  return requestJson("/api/v1/admin/customers");
}

export function fetchAdminCustomerOrders(
  userId: string,
): Promise<{ orders: OrderSummary[] }> {
  return requestJson(
    `/api/v1/admin/customers/${encodeURIComponent(userId)}/orders`,
  );
}

export function updateAdminCustomerStatus(
  userId: string,
  status: "ACTIVE" | "SUSPENDED",
): Promise<{ id: string; status: string }> {
  return requestJson(
    `/api/v1/admin/customers/${encodeURIComponent(userId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );
}

export function fetchAdminCoupons(): Promise<{
  coupons: AdminCouponRecord[];
}> {
  return requestJson("/api/v1/admin/coupons");
}

export function saveAdminCoupon(input: {
  code: string;
  description?: string;
  discountType: "PERCENT" | "FLAT_PAISE";
  discountValue: number;
  minOrderInr?: number;
  maxDiscountInr?: number | null;
  eligibleTier?: "ALL" | "RETAIL" | "WHOLESALE";
  usageLimit?: number | null;
  isActive?: boolean;
}): Promise<{ code: string }> {
  return requestJson("/api/v1/admin/coupons", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function toggleAdminCoupon(
  couponId: string,
): Promise<{ id: string; isActive: boolean }> {
  return requestJson(
    `/api/v1/admin/coupons/${encodeURIComponent(couponId)}/toggle`,
    { method: "PATCH" },
  );
}

export function fetchAdminDeliveryConfig(): Promise<AdminDeliveryConfig> {
  return requestJson("/api/v1/admin/delivery");
}

export function updateAdminDeliverySettings(input: {
  frozenRadiusKm: number;
  frozenBaseChargeInr: number;
  frozenFreeAboveInr: number | null;
  frozenEtaText: string;
  frozenTemporarilyPaused: boolean;
}): Promise<{ updated: boolean }> {
  return requestJson("/api/v1/admin/delivery/settings", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function updateAdminShippingRule(
  ruleId: string,
  input: {
    baseChargeInr: number;
    perExtra500gInr: number;
    freeAboveInr: number | null;
    estimatedDaysMin: number;
    estimatedDaysMax: number;
    isActive: boolean;
  },
): Promise<{ id: string; updated: boolean }> {
  return requestJson(
    `/api/v1/admin/delivery/shipping-rules/${encodeURIComponent(ruleId)}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );
}

export function upsertAdminPincode(input: {
  pincode: string;
  city: string;
  district: string;
  state: string;
  zoneCode: "LOCAL_AP_TG" | "SOUTH_INDIA" | "REST_OF_INDIA";
  latitude: number;
  longitude: number;
  packagingServiceable: boolean;
  codAvailable: boolean;
}): Promise<{ pincode: string }> {
  return requestJson("/api/v1/admin/delivery/pincodes", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function downloadAdminCsv(
  url: string,
  fallbackFilename: string,
): Promise<void> {
  const response = await fetch(resolveApiUrl(url), {
    credentials: "include",
    headers: getMobileAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error(`Export failed (${response.status})`);
  }
  const blob = await response.blob();

  if (
    isNativeApp() &&
    typeof File !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function"
  ) {
    const file = new File([blob], fallbackFilename, { type: "text/csv" });
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: fallbackFilename,
        files: [file],
      });
      return;
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = fallbackFilename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export function formatPaiseToInr(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}

// --- NEXUS Extensions: Promotions, Personalized Feed, AI Assistant, Visual Search, Notifications, Invoices & Returns ---

export function fetchStorefrontPromotions(): Promise<{
  items: PromotionCampaign[];
}> {
  return requestJson("/api/v1/storefront/promotions");
}

export function fetchPersonalizedStorefront(
  pincode?: string | null,
): Promise<PersonalizedStorefrontResponse> {
  const qs =
    pincode && /^[1-9][0-9]{5}$/.test(pincode.trim())
      ? `?pincode=${encodeURIComponent(pincode.trim())}`
      : "";
  return requestJson<PersonalizedStorefrontResponse>(
    `/api/v1/storefront/personalized${qs}`,
  );
}

export function sendAssistantChat(input: {
  message: string;
  pincode?: string | null;
  sessionKey?: string;
}): Promise<AssistantChatResponse> {
  return requestJson<AssistantChatResponse>("/api/v1/assistant/chat", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function runVisualProductSearch(input: {
  imageBase64?: string;
  hint?: string;
}): Promise<{
  aiVisionAvailable: boolean;
  extractedKeywords: string[];
  note: string;
  items: CatalogPreviewItem[];
}> {
  return requestJson("/api/v1/catalog/visual-search", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchMyNotifications(): Promise<{
  items: UserNotificationItem[];
  unreadCount: number;
}> {
  return requestJson("/api/v1/me/notifications");
}

export function markNotificationRead(id?: string): Promise<{ updated: boolean }> {
  return requestJson("/api/v1/me/notifications/read", {
    method: "PATCH",
    body: JSON.stringify(id ? { id } : {}),
  });
}

export function recordRecentlyViewedItem(
  productId: string,
): Promise<{ recorded: boolean }> {
  return requestJson(
    `/api/v1/me/recently-viewed/${encodeURIComponent(productId)}`,
    { method: "POST" },
  );
}

export function fetchOrderInvoice(orderId: string): Promise<OrderInvoiceData> {
  return requestJson<OrderInvoiceData>(
    `/api/v1/orders/${encodeURIComponent(orderId)}/invoice`,
  );
}

export function submitOrderReturnRequest(
  orderId: string,
  input: { reason: string; details?: string },
): Promise<OrderReturnRequestItem> {
  return requestJson<OrderReturnRequestItem>(
    `/api/v1/orders/${encodeURIComponent(orderId)}/return-request`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

// Admin NEXUS endpoints
export function fetchAdminPromotions(): Promise<{
  items: PromotionCampaign[];
}> {
  return requestJson("/api/v1/admin/promotions");
}

export function createAdminPromotion(input: {
  title: string;
  subtitle: string;
  badgeText?: string;
  imageUrl?: string | null;
  targetUrl?: string;
  ctaLabel?: string;
  termsText?: string;
  fulfilmentScope?: "ALL" | "NATIONAL_PACKAGING" | "LOCAL_FROZEN";
  endsAt?: string | null;
}): Promise<{ id: string }> {
  return requestJson("/api/v1/admin/promotions", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function toggleAdminPromotion(
  id: string,
): Promise<{ id: string; isActive: boolean }> {
  return requestJson(`/api/v1/admin/promotions/${encodeURIComponent(id)}/toggle`, {
    method: "PATCH",
  });
}

export function fetchAdminPriceGroups(): Promise<{
  items: CustomerPriceGroup[];
}> {
  return requestJson("/api/v1/admin/price-groups");
}

export function createAdminPriceGroup(input: {
  code: string;
  name: string;
  description?: string;
  defaultDiscountPct: number;
}): Promise<{ id: string; code: string }> {
  return requestJson("/api/v1/admin/price-groups", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function assignAdminCustomerPriceGroup(
  userId: string,
  priceGroupId: string | null,
): Promise<{ userId: string; priceGroupId: string | null }> {
  return requestJson(
    `/api/v1/admin/customers/${encodeURIComponent(userId)}/price-group`,
    {
      method: "POST",
      body: JSON.stringify({ priceGroupId }),
    },
  );
}

export function fetchAdminReturns(): Promise<{
  items: OrderReturnRequestItem[];
}> {
  return requestJson("/api/v1/admin/returns");
}

export function updateAdminReturnStatus(
  id: string,
  input: { status: "APPROVED" | "REJECTED" | "COMPLETED"; adminNotes?: string },
): Promise<{ id: string; status: string }> {
  return requestJson(`/api/v1/admin/returns/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function uploadAdminProductImage(input: {
  filename?: string;
  mimeType: string;
  base64Data: string;
}): Promise<{ key: string; imageUrl: string }> {
  return requestJson("/api/v1/admin/upload-image", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchAdminBillSettings(): Promise<BillSettingsConfig> {
  return requestJson<BillSettingsConfig>("/api/v1/admin/bill-settings");
}

export function fetchAdminStorefrontSettings(): Promise<StorefrontSettingsConfig> {
  return requestJson<StorefrontSettingsConfig>(
    "/api/v1/admin/storefront-settings",
  );
}

export function saveAdminStorefrontSettings(
  input: StorefrontSettingsConfig,
): Promise<StorefrontSettingsConfig> {
  return requestJson<StorefrontSettingsConfig>(
    "/api/v1/admin/storefront-settings",
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );
}

export function saveAdminBillSettings(
  input: BillSettingsConfig,
): Promise<BillSettingsConfig> {
  return requestJson<BillSettingsConfig>("/api/v1/admin/bill-settings", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function fetchAdminCustomerLedger(
  userId: string,
): Promise<CustomerLedgerSummary> {
  return requestJson<CustomerLedgerSummary>(
    `/api/v1/admin/customers/${encodeURIComponent(userId)}/ledger`,
  );
}

export function recordAdminCustomerLedgerEntry(
  userId: string,
  input: {
    entryType: "OPENING_BALANCE" | "CREDIT_ADJUSTMENT" | "PAYMENT_RECEIVED";
    amountInr: number;
    note: string;
    orderId?: string | null;
  },
): Promise<CustomerLedgerSummary> {
  return requestJson<CustomerLedgerSummary>(
    `/api/v1/admin/customers/${encodeURIComponent(userId)}/ledger`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function updateAdminCustomerCode(
  userId: string,
  customerCode: string,
): Promise<{ userId: string; customerCode: string }> {
  return requestJson<{ userId: string; customerCode: string }>(
    `/api/v1/admin/customers/${encodeURIComponent(userId)}/code`,
    {
      method: "PATCH",
      body: JSON.stringify({ customerCode }),
    },
  );
}
