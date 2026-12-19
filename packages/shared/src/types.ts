import type { FulfilmentType } from "./constants";

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
  fulfilmentType: FulfilmentType | "MIXED";
  description: string;
  imageUrl: string | null;
  productCount: number;
}

export interface BrandSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isFeatured: boolean;
}

export interface CatalogPreviewItem {
  id: string;
  sku: string;
  name: string;
  slug: string;
  fulfilmentType: FulfilmentType;
  categoryName: string;
  categorySlug: string;
  brandName: string | null;
  shortDescription: string;
  packSize: string;
  unit: string;
  minOrderQty: number;
  cartonQuantity: number | null;
  imageUrl: string | null;
  isPlaceholderAsset: boolean;
  isSampleListing: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isTemporarilyUnavailable: boolean;
  pricingStatus: "CONFIGURED" | "PENDING_ADMIN_ENTRY";
  retailPricePaise: number | null;
  promoPricePaise: number | null;
  stockStatus: "IN_STOCK" | "OUT_OF_STOCK" | "PENDING_ADMIN_ENTRY";
}

export interface DeliveryCheckResult {
  pincode: string;
  foundInDirectory: boolean;
  location: {
    city: string;
    district: string;
    state: string;
    zoneCode: string;
  } | null;
  origin: {
    name: string;
    pincode: string;
    latitude: number;
    longitude: number;
    frozenRadiusKm: number;
  };
  distanceKm: number | null;
  packaging: {
    serviceable: boolean;
    status: "SERVICEABLE" | "NOT_SERVICEABLE" | "UNVERIFIED_PINCODE";
    codAvailable: boolean;
    baseChargePaise: number | null;
    freeAbovePaise: number | null;
    estimatedDeliveryText: string;
    message: string;
  };
  frozen: {
    eligible: boolean;
    status:
      | "ELIGIBLE"
      | "OUTSIDE_50KM_RADIUS"
      | "TEMPORARILY_PAUSED"
      | "COORDINATES_REQUIRED";
    chargePaise: number | null;
    freeAbovePaise: number | null;
    estimatedDeliveryText: string | null;
    message: string;
  };
}

export interface StorefrontHomeResponse {
  store: {
    name: string;
    addressLine: string;
    district: string;
    state: string;
    pincode: string;
    phone: string;
    frozenRadiusKm: number;
    frozenTemporarilyPaused: boolean;
  };
  categories: CategorySummary[];
  packagingPreviews: CatalogPreviewItem[];
  frozenPreviews: CatalogPreviewItem[];
  brands: BrandSummary[];
  stats: {
    totalCategories: number;
    packagingCategories: number;
    frozenCategories: number;
    verifiedPincodesCount: number;
    configuredProductsCount: number;
    samplePreviewCount: number;
  };
}

export interface PincodeQuickOption {
  pincode: string;
  city: string;
  district: string;
  state: string;
  distanceKm: number;
  frozenEligible: boolean;
  packagingServiceable: boolean;
}
