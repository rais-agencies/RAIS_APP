const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending Confirmation",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  PARTIALLY_DISPATCHED: "Partially Dispatched",
  DISPATCHED: "Dispatched",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "Payment Pending",
  AWAITING_CONFIRMATION: "Awaiting Confirmation",
  PAID: "Paid",
  FAILED: "Payment Failed",
  REFUNDED: "Refunded",
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  COD: "Cash / UPI on Delivery",
  MANUAL_TEST: "Pay on Depot Confirmation",
  RAZORPAY: "Razorpay (UPI / Cards / NetBanking)",
  CASHFREE: "Cashfree Payments",
};

const FULFILMENT_TYPE_LABELS: Record<string, string> = {
  NATIONAL_PACKAGING: "Pan-India Courier",
  LOCAL_FROZEN: "50 km Frozen Delivery",
  MIXED: "Pan-India & Local Frozen",
};

const FULFILMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending Dispatch",
  PACKED: "Packed & Ready",
  DISPATCHED: "Dispatched",
  IN_TRANSIT: "In Transit",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  FAILED: "Delivery Failed",
  CANCELLED: "Cancelled",
};

const CUSTOMER_TIER_LABELS: Record<string, string> = {
  GUEST: "Guest",
  RETAIL: "Retail Customer",
  WHOLESALE: "Wholesale Trade",
};

const WHOLESALE_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending Review",
  APPROVED: "Approved Trade Account",
  REJECTED: "Not Approved",
  SUSPENDED: "Suspended",
};

const SHIPPING_ZONE_LABELS: Record<string, string> = {
  LOCAL_AP_TG: "Local (AP & Telangana)",
  SOUTH_INDIA: "South India",
  REST_OF_INDIA: "Rest of India",
};

const AUDIT_ACTION_LABELS: Record<string, string> = {
  USER_REGISTERED: "Account Registered",
  USER_LOGIN: "Account Signed In",
  WHOLESALE_APPLIED: "Wholesale Application Submitted",
  WHOLESALE_APPROVED: "Wholesale Account Approved",
  WHOLESALE_REJECTED: "Wholesale Application Rejected",
  WHOLESALE_SUSPENDED: "Wholesale Account Suspended",
  ORDER_CREATED: "Order Placed",
  ORDER_STATUS_UPDATED: "Order Status Updated",
  ADMIN_PAYMENT_UPDATED: "Payment Recorded",
  PACKAGING_SHIPMENT_UPDATED: "Packaging Shipment Updated",
  FROZEN_DELIVERY_UPDATED: "Local Frozen Delivery Updated",
  PRODUCT_QUICK_UPDATED: "Product Rate / Stock Updated",
  PRODUCT_CREATED: "Product Created",
  PRODUCT_UPDATED: "Product Updated",
  PRODUCT_CSV_IMPORTED: "Products CSV Imported",
  CUSTOMER_STATUS_UPDATED: "Customer Status Updated",
  DELIVERY_SETTINGS_UPDATED: "Delivery Settings Updated",
  SHIPPING_RULE_UPDATED: "Shipping Rule Updated",
  PINCODE_ADDED: "PIN Code Added",
  COUPON_CREATED: "Coupon Created",
  COUPON_TOGGLED: "Coupon Status Toggled",
  ACCOUNT_DELETION_REQUESTED: "Account Deletion Requested",
};

function fallbackHumanize(value: string): string {
  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

export function formatOrderStatus(status: string): string {
  return ORDER_STATUS_LABELS[status] ?? fallbackHumanize(status);
}

export function formatPaymentStatus(status: string): string {
  return PAYMENT_STATUS_LABELS[status] ?? fallbackHumanize(status);
}

export function formatPaymentMethod(method: string): string {
  return PAYMENT_METHOD_LABELS[method] ?? fallbackHumanize(method);
}

export function formatFulfilmentType(type: string): string {
  return FULFILMENT_TYPE_LABELS[type] ?? fallbackHumanize(type);
}

export function formatFulfilmentStatus(status: string): string {
  return FULFILMENT_STATUS_LABELS[status] ?? fallbackHumanize(status);
}

export function formatCustomerTier(tier: string): string {
  return CUSTOMER_TIER_LABELS[tier] ?? fallbackHumanize(tier);
}

export function formatWholesaleStatus(status: string): string {
  return WHOLESALE_STATUS_LABELS[status] ?? fallbackHumanize(status);
}

export function formatShippingZone(zone: string): string {
  return SHIPPING_ZONE_LABELS[zone] ?? fallbackHumanize(zone);
}

export function formatAuditAction(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? fallbackHumanize(action);
}

/**
 * Formats an ISO / SQLite UTC timestamp into readable India Standard Time.
 */
export function formatIstDateTime(
  rawTimestamp: string | null | undefined,
  options?: { dateOnly?: boolean },
): string {
  if (!rawTimestamp) return "—";
  const normalized = rawTimestamp.includes("T")
    ? rawTimestamp
    : `${rawTimestamp.replace(" ", "T")}Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return rawTimestamp;
  }

  if (options?.dateOnly) {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(parsed);
  }

  return `${new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(parsed)} IST`;
}

/**
 * Joins non-empty address segments while removing case-insensitive consecutive duplicates
 * (for example "Tirupati, Tirupati, Tirupati" -> "Tirupati").
 */
export function formatDedupedAddressLine(
  parts: Array<string | null | undefined>,
  pincode?: string | null,
): string {
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const raw of parts) {
    if (!raw) continue;
    for (const piece of raw.split(",")) {
      const trimmed = piece.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      cleaned.push(trimmed);
    }
  }

  const base = cleaned.join(", ");
  const cleanPin = pincode?.trim();
  if (!cleanPin) return base;
  if (base.toLowerCase().includes(cleanPin.toLowerCase())) return base;
  return base ? `${base} – ${cleanPin}` : cleanPin;
}
