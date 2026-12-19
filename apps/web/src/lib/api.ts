import type {
  CatalogPreviewItem,
  DeliveryCheckResult,
  FulfilmentType,
  PincodeQuickOption,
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

async function requestJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  const payload = (await response.json()) as ApiSuccess<T> | ApiFailure;
  if (!response.ok || !payload.ok) {
    const message =
      "error" in payload ? payload.error : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload.data;
}

export function fetchStorefrontHome(): Promise<StorefrontHomeResponse> {
  return requestJson<StorefrontHomeResponse>("/api/v1/storefront/home");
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
