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
  productCount?: number;
}

export interface ProductImageItem {
  id: string;
  imageUrl: string;
  altText: string;
  isPrimary: boolean;
  isPlaceholder: boolean;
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
  brandSlug: string | null;
  shortDescription: string;
  packSize: string;
  unit: string;
  weightGrams: number;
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
  wholesalePricePaise?: number | null;
  wholesalePromoPricePaise?: number | null;
  stockStatus: "IN_STOCK" | "OUT_OF_STOCK" | "PENDING_ADMIN_ENTRY";
}

export interface WholesaleBulkSlab {
  minQty: number;
  unitPricePaise: number;
  promoPricePaise: number | null;
}

export interface ProductDetail extends CatalogPreviewItem {
  description: string;
  specifications: Record<string, string>;
  images: ProductImageItem[];
  category: CategorySummary;
  brand: BrandSummary | null;
  wholesaleAccess: {
    visible: boolean;
    message: string;
    unitPricePaise?: number | null;
    promoPricePaise?: number | null;
    slabs?: WholesaleBulkSlab[];
  };
  relatedItems: CatalogPreviewItem[];
}

export type UserRole = "CUSTOMER" | "ADMIN" | "STAFF";
export type AccountType = "RETAIL" | "WHOLESALE";
export type AccountStatus = "ACTIVE" | "SUSPENDED" | "PENDING_DELETION" | "DELETED";
export type WholesaleApplicationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";

export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  preferredLanguage: "en" | "te";
  role: UserRole;
  accountType: AccountType;
  status: AccountStatus;
  wholesaleApproved: boolean;
}

export interface WholesaleApplicationSummary {
  id: string;
  userId: string;
  businessName: string;
  contactPerson: string;
  mobile: string;
  email: string | null;
  businessType: string;
  businessAddress: string;
  pincode: string;
  gstNumber: string | null;
  verificationNotes: string | null;
  status: WholesaleApplicationStatus;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  applicantEmail?: string | null;
  applicantPhone?: string | null;
  applicantName?: string | null;
}

export interface CustomerAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  district: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
}

export interface AccountProfileResponse {
  user: AuthUser;
  wholesaleApplication: WholesaleApplicationSummary | null;
  addresses: CustomerAddress[];
  wishlistProductIds: string[];
}

export type CatalogSortOption =
  | "popular"
  | "newest"
  | "price_asc"
  | "price_desc"
  | "name_asc";

export type CatalogTagFilter =
  | "all"
  | "featured"
  | "best_seller"
  | "new_arrival"
  | "offers";

export type CatalogAvailabilityFilter =
  | "all"
  | "in_stock"
  | "priced_only";

export interface CatalogPageResponse {
  items: CatalogPreviewItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  facets: {
    categories: CategorySummary[];
    brands: BrandSummary[];
    fulfilmentCounts: {
      all: number;
      packaging: number;
      frozen: number;
    };
  };
}

export interface SearchSuggestionsResponse {
  query: string;
  categories: CategorySummary[];
  brands: BrandSummary[];
  products: CatalogPreviewItem[];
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
  bestSellers: CatalogPreviewItem[];
  newArrivals: CatalogPreviewItem[];
  specialOffers: CatalogPreviewItem[];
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
