import type {
  AccountProfileResponse,
  AuthUser,
  BusinessType,
  CartSummaryResponse,
  CatalogAvailabilityFilter,
  CatalogPageResponse,
  CatalogPreviewItem,
  CatalogSortOption,
  CatalogTagFilter,
  CategorySummary,
  CustomerAddress,
  DeliveryCheckResult,
  FulfilmentType,
  OrderDetail,
  OrderSummary,
  PincodeQuickOption,
  ProductDetail,
  SearchSuggestionsResponse,
  StorefrontHomeResponse,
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
  sort?: CatalogSortOption;
  page?: number;
  limit?: number;
}

async function requestJson<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    credentials: "include",
    ...options,
    headers: {
      Accept: "application/json",
      ...(options?.body ? { "Content-Type": "application/json" } : {}),
      ...(options?.headers ?? {}),
    },
  });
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
  const response = await fetch("/api/v1/health", {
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

export function registerUser(input: {
  fullName: string;
  email?: string;
  phone?: string;
  password: string;
  preferredLanguage?: "en" | "te";
}): Promise<AuthSessionPayload> {
  return requestJson<AuthSessionPayload>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function loginUser(input: {
  identifier: string;
  password: string;
}): Promise<AuthSessionPayload> {
  return requestJson<AuthSessionPayload>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function logoutUser(): Promise<{ loggedOut: boolean }> {
  return requestJson<{ loggedOut: boolean }>("/api/v1/auth/logout", {
    method: "POST",
  });
}

export function fetchMyAccount(): Promise<AccountProfileResponse> {
  return requestJson<AccountProfileResponse>("/api/v1/me");
}

export function updateMyProfile(input: {
  fullName: string;
  preferredLanguage?: "en" | "te";
}): Promise<{ fullName: string; preferredLanguage: "en" | "te" }> {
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

export function deleteCustomerAddress(
  id: string,
): Promise<{ deleted: boolean }> {
  return requestJson(`/api/v1/me/addresses/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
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

export function formatPaiseToInr(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}
