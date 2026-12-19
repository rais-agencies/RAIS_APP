export const RAIS_BUSINESS_INFO = {
  brandName: "RAIS Agencies",
  shortName: "RAIS",
  tagline: "Pan-India Food Packaging & Local Cold-Chain Frozen Foods",
  addressLine:
    "Door No. 63/1, Beside Indel Money Bank, Sundupalli Road, Opp. Reddies Colony, Rayachoty – 516269",
  district: "Annamayya District",
  state: "Andhra Pradesh",
  country: "India",
  pincode: "516269",
  phone: "9347453135",
  upiId: "9347453135@ybl",
  coordinates: {
    latitude: 14.0583,
    longitude: 78.7517,
  },
  frozenRadiusKm: 50,
} as const;

export const FULFILMENT_TYPES = {
  NATIONAL_PACKAGING: "NATIONAL_PACKAGING",
  LOCAL_FROZEN: "LOCAL_FROZEN",
} as const;

export type FulfilmentType =
  (typeof FULFILMENT_TYPES)[keyof typeof FULFILMENT_TYPES];

export const CUSTOMER_TIERS = {
  GUEST: "GUEST",
  RETAIL: "RETAIL",
  WHOLESALE: "WHOLESALE",
} as const;

export type CustomerTier =
  (typeof CUSTOMER_TIERS)[keyof typeof CUSTOMER_TIERS];

export const BUSINESS_TYPES = [
  "RESTAURANT",
  "CAFE",
  "QSR",
  "RETAIL_SHOP",
  "DISTRIBUTOR",
  "OTHER",
] as const;

export type BusinessType = (typeof BUSINESS_TYPES)[number];

export const INDIAN_PINCODE_REGEX = /^[1-9][0-9]{5}$/;
