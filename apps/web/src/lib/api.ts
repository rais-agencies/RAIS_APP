import type {
  CatalogAvailabilityFilter,
  CatalogPageResponse,
  CatalogPreviewItem,
  CatalogSortOption,
  CatalogTagFilter,
  CategorySummary,
  DeliveryCheckResult,
  FulfilmentType,
  PincodeQuickOption,
  ProductDetail,
  SearchSuggestionsResponse,
  StorefrontHomeResponse,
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

async function requestJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal,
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
    signal,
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
    signal,
  );
}

export function fetchProductDetail(
  slug: string,
  signal?: AbortSignal,
): Promise<ProductDetail> {
  return requestJson<ProductDetail>(
    `/api/v1/catalog/products/${encodeURIComponent(slug)}`,
    signal,
  );
}

export function fetchSearchSuggestions(
  q: string,
  signal?: AbortSignal,
): Promise<SearchSuggestionsResponse> {
  const search = new URLSearchParams({ q: q.trim() });
  return requestJson<SearchSuggestionsResponse>(
    `/api/v1/catalog/suggestions?${search.toString()}`,
    signal,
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

export function formatPaiseToInr(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}
