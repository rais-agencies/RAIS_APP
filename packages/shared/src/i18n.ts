import type { PreferredLanguage } from "./types";

export const LANGUAGE_LABELS: Record<PreferredLanguage, string> = {
  en: "English",
  te: "తెలుగు",
  hi: "हिन्दी",
};

export interface UiDictionary {
  navHome: string;
  navExplore: string;
  navAssistant: string;
  navCart: string;
  navAccount: string;
  navWishlist: string;
  shopByCategory: string;
  searchPlaceholder: string;
  heroTitle: string;
  heroSubtitle: string;
  shopPackaging: string;
  shopPackagingSub: string;
  shopFrozen: string;
  shopFrozenSub: string;
  frozenZoneTag: string;
  packagingZoneTag: string;
  addToCart: string;
  addedToCart: string;
  aiWelcomeTitle: string;
  aiInputPlaceholder: string;
}

export const UI_TRANSLATIONS: Record<PreferredLanguage, UiDictionary> = {
  en: {
    navHome: "Home",
    navExplore: "Explore",
    navAssistant: "AI Help",
    navCart: "Cart",
    navAccount: "Account",
    navWishlist: "Wishlist",
    shopByCategory: "Shop by Category",
    searchPlaceholder: "Search fries, momos, boxes...",
    heroTitle: "Everything Your Food Business Needs.",
    heroSubtitle:
      "Pan-India corrugated packaging paired with -18°C frozen snacks, fries & dairy delivered within 50 km of Rayachoty.",
    shopPackaging: "Shop Packaging",
    shopPackagingSub: "Pan-India courier dispatch",
    shopFrozen: "Shop Frozen Foods",
    shopFrozenSub: "50 km Rayachoty cold chain",
    frozenZoneTag: "50 km Frozen",
    packagingZoneTag: "Pan-India",
    addToCart: "Add to Cart",
    addedToCart: "Added",
    aiWelcomeTitle: "RAIS Shopping Companion",
    aiInputPlaceholder: "Ask about fries, boxes, under ₹500...",
  },
  te: {
    navHome: "హోమ్",
    navExplore: "కేటగిరీలు",
    navAssistant: "AI సహాయం",
    navCart: "కార్ట్",
    navAccount: "ఖాతా",
    navWishlist: "కోరికలు",
    shopByCategory: "వర్గాలు",
    searchPlaceholder: "ఫ్రైస్, మోమోస్, బాక్సులు వెతకండి...",
    heroTitle: "మీ ఫుడ్ బిజినెస్‌కు కావలసినవన్నీ ఒకే చోట.",
    heroSubtitle:
      "భారతదేశం అంతటా ప్యాకేజింగ్ మరియు రాయచోటి 50 కి.మీ పరిధిలో -18°C ఫ్రోజెన్ ఫుడ్ డెలివరీ.",
    shopPackaging: "ప్యాకేజింగ్ చూడండి",
    shopPackagingSub: "దేశవ్యాప్త కొరియర్ డెలివరీ",
    shopFrozen: "ఫ్రోజెన్ ఫుడ్ చూడండి",
    shopFrozenSub: "50 కి.మీ రాయచోటి కోల్డ్ చైన్",
    frozenZoneTag: "50 కి.మీ ఫ్రోజెన్",
    packagingZoneTag: "దేశవ్యాప్తంగా",
    addToCart: "కార్ట్‌లో వేయండి",
    addedToCart: "జోడించబడింది",
    aiWelcomeTitle: "RAIS AI షాపింగ్ సహాయకుడు",
    aiInputPlaceholder: "ఫ్రైస్, మోమోస్ లేదా ₹500 లోపు అడగండి...",
  },
  hi: {
    navHome: "होम",
    navExplore: "खोजें",
    navAssistant: "AI सहायक",
    navCart: "कार्ट",
    navAccount: "खाता",
    navWishlist: "पसंदीदा",
    shopByCategory: "श्रेणी चुनें",
    searchPlaceholder: "फ्राइज़, मोमोज़, बॉक्स खोजें...",
    heroTitle: "आपके फ़ूड बिज़नेस की हर ज़रूरत एक जगह।",
    heroSubtitle:
      "पूरे भारत में फूड पैकेजिंग और रायचोटी के 50 किमी दायरे में -18°C फ्रोज़न फूड डिलीवरी।",
    shopPackaging: "पैकेजिंग देखें",
    shopPackagingSub: "पैन-इंडिया कूरियर डिलीवरी",
    shopFrozen: "फ्रोज़न फूड देखें",
    shopFrozenSub: "50 किमी रायचोटी कोल्ड चेन",
    frozenZoneTag: "50 किमी फ्रोज़न",
    packagingZoneTag: "पैन-इंडिया",
    addToCart: "कार्ट में जोड़ें",
    addedToCart: "जुड़ गया",
    aiWelcomeTitle: "RAIS शॉपिंग सहायक",
    aiInputPlaceholder: "फ्राइज़, मोमोज़ या ₹500 के अंदर पूछें...",
  },
};
