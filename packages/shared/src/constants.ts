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

export const DEFAULT_BILL_SETTINGS = {
  headerSubtitle: "FROZEN FOODS & RESTAURANT PACKAGING SOLUTIONS",
  secondaryPhone: "9573261696",
  contactEmail: "Rais.frozenfoods@gmail.com",
  websiteUrl: "https://rais-store.pages.dev",
  gstNumber: "",
  upiId: "9347453135@ybl",
  upiPayeeName: "RAIS AGENCIES (Rayachoty Depot)",
  defaultTermsText: "Cash on Delivery / Immediate Settlement",
  dispatchScheduleText:
    "Rayachoty Central Cold-Chain Depot • -18°C Deep-Freeze Storage • Daily Dispatch (11 AM & 5 PM)",
  damagePolicyText:
    "Report damaged or thawed goods at delivery / within 2 hours.",
  signatoryLabel: "For RAIS AGENCIES — Authorised Signatory",
  thankYouTemplate: "Thank you, {customer} — We value your business!",
  crossSellTitle: "Shops like yours also order • మీకు ఉపయోగపడేవి",
  scanBannerTitle: "Scan once: order, rate, follow",
  scanBannerTelugu: "ఒకే స్కాన్: ఆర్డర్ • రేటింగ్ • ఫాలో • కేటలాగ్",
  scanTargetUrl: "https://rais-store.pages.dev",
  whatsappNumber: "919347453135",
  googleReviewUrl: "",
  instagramUrl: "",
  youtubeUrl: "",
  facebookUrl: "",
  showGstColumns: false,
  showCrossSell: true,
  showKhataPreviousDue: true,
  showUpiBox: true,
  showQrSocialBanner: true,
  showReceiverSignoff: true,
} as const;

export const DEFAULT_STOREFRONT_SETTINGS = {
  showBestSellers: true,
  bestSellersTitle: "Best Sellers",
  showDealOfTheDay: true,
  dealOfDayTitle: "Deal of the Day",
  dealOfDaySubtitle: "Special trade & kitchen pack offers on fast-moving SKUs",
  dealOfDayBadge: "DEAL OF THE DAY",
  dealOfDayValidUntil: null as string | null,
} as const;
