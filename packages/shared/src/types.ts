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
  isDealOfDay?: boolean;
  isNewArrival: boolean;
  isTemporarilyUnavailable: boolean;
  pricingStatus: "CONFIGURED" | "PENDING_ADMIN_ENTRY";
  retailPricePaise: number | null;
  promoPricePaise: number | null;
  wholesalePricePaise?: number | null;
  wholesalePromoPricePaise?: number | null;
  bulkSlabs?: WholesaleBulkSlab[];
  variantGroupId?: string | null;
  variantLabel?: string | null;
  hsnCode?: string | null;
  gstRateBps?: number;
  stockStatus: "IN_STOCK" | "OUT_OF_STOCK" | "PENDING_ADMIN_ENTRY";
}

export interface ProductVariantSibling {
  id: string;
  name: string;
  slug: string;
  variantLabel: string;
  retailPricePaise: number | null;
  promoPricePaise: number | null;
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
  variants?: ProductVariantSibling[];
}

export type UserRole = "CUSTOMER" | "ADMIN" | "STAFF";
export type AccountType = "RETAIL" | "WHOLESALE";
export type AccountStatus = "ACTIVE" | "SUSPENDED" | "PENDING_DELETION" | "DELETED";
export type WholesaleApplicationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";

export type PreferredLanguage = "en" | "te" | "hi";

export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  preferredLanguage: PreferredLanguage;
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

// --- Stage 4: Cart, Checkout, Fulfilment, Orders & Payments ---

export interface CartItemView {
  id: string;
  productId: string;
  sku: string;
  name: string;
  slug: string;
  fulfilmentType: FulfilmentType;
  imageUrl: string | null;
  packSize: string;
  unit: string;
  weightGrams: number;
  minOrderQty: number;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  pricingTierApplied: "RETAIL" | "WHOLESALE";
  availableStock: number;
  isTemporarilyUnavailable: boolean;
  isSampleListing: boolean;
  gstRateBps?: number;
  hsnCode?: string | null;
  includedTaxPaise?: number;
}

export interface CartFulfilmentGroupSummary {
  fulfilmentType: FulfilmentType;
  items: CartItemView[];
  itemCount: number;
  subtotalPaise: number;
  totalWeightGrams: number;
  eligible: boolean;
  eligibilityMessage: string;
  deliveryChargePaise: number;
  estimatedDeliveryText: string | null;
}

export interface AppliedCouponView {
  code: string;
  description: string;
  discountPaise: number;
}

export interface CartSummaryResponse {
  cartId: string | null;
  pincode: string | null;
  deliveryCheck: DeliveryCheckResult | null;
  packagingGroup: CartFulfilmentGroupSummary;
  frozenGroup: CartFulfilmentGroupSummary;
  appliedCoupon: AppliedCouponView | null;
  couponError: string | null;
  totals: {
    itemCount: number;
    subtotalPaise: number;
    discountPaise: number;
    packagingShippingPaise: number;
    frozenDeliveryPaise: number;
    shippingPaise: number;
    taxPaise: number;
    includedTaxPaise?: number;
    grandTotalPaise: number;
    checkoutAllowedAll: boolean;
    checkoutPackagingOnlyAllowed: boolean;
  };
}

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "PARTIALLY_DISPATCHED"
  | "COMPLETED"
  | "CANCELLED"
  | "REFUNDED";

export type PaymentStatus =
  | "PENDING"
  | "AWAITING_CONFIRMATION"
  | "PAID"
  | "FAILED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export type PaymentMethod = "COD" | "MANUAL_TEST" | "RAZORPAY" | "CASHFREE";

export interface OrderItemView {
  id: string;
  productId: string;
  fulfilmentType: FulfilmentType;
  productName: string;
  sku: string;
  packSize: string;
  unit: string;
  quantity: number;
  unitPricePaise: number;
  discountPaise: number;
  lineTotalPaise: number;
}

export interface OrderFulfilmentView {
  id: string;
  fulfilmentType: FulfilmentType;
  status: string;
  deliveryChargePaise: number;
  estimatedDeliveryText: string | null;
  items: OrderItemView[];
  shipment: {
    courierName: string | null;
    awbNumber: string | null;
    trackingUrl: string | null;
    weightGrams: number | null;
    status: string;
  } | null;
  localDelivery: {
    distanceKm: number;
    deliverySlot: string | null;
    driverName: string | null;
    driverPhone: string | null;
    status: string;
  } | null;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  customerTier: "RETAIL" | "WHOLESALE";
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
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

export interface OrderDetail extends OrderSummary {
  shippingAddress: {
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
  };
  notes: string | null;
  fulfilments: OrderFulfilmentView[];
  payment: {
    id: string;
    provider: PaymentMethod;
    amountPaise: number;
    status: string;
    signatureVerified: boolean;
  } | null;
}

// --- Stage 5: Admin Dashboard, Catalog, Orders, Customers & Settings ---

export interface AdminDashboardSummary {
  totalOrders: number;
  totalSalesPaise: number;
  retailOrders: number;
  wholesaleOrders: number;
  packagingOrders: number;
  frozenOrders: number;
  pendingOrders: number;
  lowStockProductsCount: number;
  pendingWholesaleCount: number;
  activeProductsCount: number;
  lowStockItems: Array<{
    id: string;
    sku: string;
    name: string;
    stockQty: number;
    reservedQty: number;
    lowStockThreshold: number;
  }>;
}

export interface AdminProductRecord {
  id: string;
  sku: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  brandId: string | null;
  brandName: string | null;
  fulfilmentType: FulfilmentType;
  shortDescription: string;
  description: string;
  specificationsJson: string;
  packSize: string;
  unit: string;
  weightGrams: number;
  cartonQuantity: number | null;
  minOrderQty: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isDealOfDay?: boolean;
  isNewArrival: boolean;
  isTemporarilyUnavailable: boolean;
  isActive: boolean;
  isSamplePlaceholder: boolean;
  retailPricePaise: number | null;
  retailPromoPaise: number | null;
  wholesalePricePaise: number | null;
  wholesalePromoPaise: number | null;
  stockQty: number;
  reservedQty: number;
  lowStockThreshold: number;
  images: ProductImageItem[];
}

export interface AdminCustomerRecord {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  role: UserRole;
  accountType: AccountType;
  status: AccountStatus;
  wholesaleStatus: WholesaleApplicationStatus | null;
  businessName: string | null;
  orderCount: number;
  totalSpentPaise: number;
  customerCode?: string | null;
  outstandingDuePaise?: number;
  createdAt: string;
}

export interface BillSettingsConfig {
  headerSubtitle: string;
  secondaryPhone: string;
  contactEmail: string;
  websiteUrl: string;
  gstNumber: string;
  upiId: string;
  upiPayeeName: string;
  defaultTermsText: string;
  dispatchScheduleText: string;
  damagePolicyText: string;
  signatoryLabel: string;
  thankYouTemplate: string;
  crossSellTitle: string;
  scanBannerTitle: string;
  scanBannerTelugu: string;
  scanTargetUrl: string;
  whatsappNumber: string;
  googleReviewUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  facebookUrl: string;
  showGstColumns: boolean;
  showCrossSell: boolean;
  showKhataPreviousDue: boolean;
  showUpiBox: boolean;
  showQrSocialBanner: boolean;
  showReceiverSignoff: boolean;
  updatedAt?: string;
}

export interface CustomerLedgerEntry {
  id: string;
  userId: string;
  orderId: string | null;
  entryType: "OPENING_BALANCE" | "CREDIT_ADJUSTMENT" | "PAYMENT_RECEIVED";
  amountPaise: number;
  note: string;
  recordedBy: string | null;
  createdAt: string;
}

export interface CustomerLedgerSummary {
  userId: string;
  fullName: string;
  customerCode: string | null;
  phone: string | null;
  unpaidOrdersPaise: number;
  ledgerNetPaise: number;
  totalOutstandingPaise: number;
  entries: CustomerLedgerEntry[];
}

export interface AdminCouponRecord {
  id: string;
  code: string;
  description: string;
  discountType: "PERCENT" | "FLAT_PAISE";
  discountValue: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  eligibleTier: "ALL" | "RETAIL" | "WHOLESALE";
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface AdminDeliveryConfig {
  settings: {
    originName: string;
    originAddress: string;
    originPincode: string;
    originLat: number;
    originLng: number;
    frozenRadiusKm: number;
    frozenBaseChargePaise: number;
    frozenFreeAbovePaise: number | null;
    frozenEtaText: string;
    frozenTemporarilyPaused: boolean;
  };
  shippingRules: Array<{
    id: string;
    name: string;
    zoneCode: "LOCAL_AP_TG" | "SOUTH_INDIA" | "REST_OF_INDIA";
    baseChargePaise: number;
    perExtra500gPaise: number;
    freeAbovePaise: number | null;
    estimatedDaysMin: number;
    estimatedDaysMax: number;
    isActive: boolean;
  }>;
  pincodes: Array<{
    pincode: string;
    city: string;
    district: string;
    state: string;
    zoneCode: "LOCAL_AP_TG" | "SOUTH_INDIA" | "REST_OF_INDIA";
    latitude: number;
    longitude: number;
    packagingServiceable: boolean;
    codAvailable: boolean;
  }>;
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
  | "deal_of_day"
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

export interface StorefrontSettingsConfig {
  showBestSellers: boolean;
  bestSellersTitle: string;
  showDealOfTheDay: boolean;
  dealOfDayTitle: string;
  dealOfDaySubtitle: string;
  dealOfDayBadge: string;
  dealOfDayValidUntil: string | null;
  updatedAt?: string;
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
  merchandising?: StorefrontSettingsConfig;
  categories: CategorySummary[];
  packagingPreviews: CatalogPreviewItem[];
  frozenPreviews: CatalogPreviewItem[];
  bestSellers: CatalogPreviewItem[];
  dealOfTheDay?: CatalogPreviewItem[];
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

// --- NEXUS Extensions: Promotions, Personalized Feed, Notifications, AI Assistant, Invoices, Price Groups & Returns ---

export interface PromotionCampaign {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  imageUrl: string | null;
  targetUrl: string;
  ctaLabel: string;
  termsText: string;
  fulfilmentScope: "ALL" | "NATIONAL_PACKAGING" | "LOCAL_FROZEN";
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export interface UserNotificationItem {
  id: string;
  title: string;
  body: string;
  category: "ORDER" | "ACCOUNT" | "OFFER" | "SYSTEM";
  actionUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface PersonalizedStorefrontResponse {
  promotions: PromotionCampaign[];
  recentlyViewed: CatalogPreviewItem[];
  frequentlyPurchased: CatalogPreviewItem[];
  popularNearYou: CatalogPreviewItem[];
  bulkDeals: CatalogPreviewItem[];
}

export interface AssistantQuickAction {
  label: string;
  to: string;
}

export interface AssistantChatResponse {
  reply: string;
  intent: string;
  aiPowered: boolean;
  pincodeEvaluated: string | null;
  frozenEligible: boolean | null;
  items: CatalogPreviewItem[];
  quickActions: AssistantQuickAction[];
}

export interface CustomerPriceGroup {
  id: string;
  code: string;
  name: string;
  description: string;
  defaultDiscountPct: number;
  isActive: boolean;
  memberCount?: number;
}

export interface OrderReturnRequestItem {
  id: string;
  orderId: string;
  orderNumber?: string;
  reason: string;
  details: string | null;
  status: "REQUESTED" | "APPROVED" | "REJECTED" | "COMPLETED";
  adminNotes: string | null;
  createdAt: string;
}

export interface BillCrossSellItem {
  id: string;
  slug: string;
  name: string;
  packSize: string;
  imageUrl: string | null;
  inStock: boolean;
  retailPricePaise: number | null;
  whatsappText: string;
}

export interface OrderInvoiceData {
  invoiceNumber: string;
  orderNumber: string;
  issuedAt: string;
  billType: "WHOLESALE BILL" | "RETAIL BILL";
  billStatusStamp: "ISSUED" | "PAID" | "CANCELLED" | "REFUNDED";
  seller: {
    name: string;
    subtitle: string;
    address: string;
    phone: string;
    secondaryPhone: string;
    email: string;
    websiteUrl: string;
    gstNumber: string;
    upiId: string;
    upiPayeeName: string;
    state: string;
  };
  buyer: {
    name: string;
    businessName: string | null;
    customerCode: string;
    phone: string;
    addressLine: string;
    pincode: string;
    state: string;
    customerTier: "RETAIL" | "WHOLESALE";
    termsText: string;
    payByDate: string;
  };
  isInterState: boolean;
  items: Array<{
    sku: string;
    name: string;
    hsnCode: string;
    qty: number;
    packSize: string;
    unit: string;
    ratePaise: number;
    gstRateBps: number;
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    lineTotalPaise: number;
  }>;
  totals: {
    subtotalPaise: number;
    discountPaise: number;
    shippingPaise: number;
    taxableTotalPaise: number;
    cgstTotalPaise: number;
    sgstTotalPaise: number;
    igstTotalPaise: number;
    includedTaxTotalPaise: number;
    grandTotalPaise: number;
  };
  ledger: {
    billTotalPaise: number;
    previousDuePaise: number;
    currentBalanceDuePaise: number;
    totalDueInWords: string;
  };
  crossSellItems: BillCrossSellItem[];
  billConfig: BillSettingsConfig;
  paymentMethod: string;
  paymentStatus: string;
}
