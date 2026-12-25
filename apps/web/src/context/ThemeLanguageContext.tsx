import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  UI_TRANSLATIONS,
  type PreferredLanguage,
  type UiDictionary,
} from "@rais/shared";
import { recordRecentlyViewedItem } from "../lib/api";

export type AppThemeMode = "light" | "dark";

interface ThemeLanguageContextValue {
  theme: AppThemeMode;
  setTheme: (mode: AppThemeMode) => void;
  toggleTheme: () => void;
  language: PreferredLanguage;
  setLanguage: (lang: PreferredLanguage) => void;
  t: UiDictionary;
  recentSearches: string[];
  addRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;
  recentlyViewedIds: string[];
  trackProductView: (productId: string, isLoggedIn: boolean) => void;
}

const THEME_KEY = "rais_theme_v2";
const LANG_KEY = "rais_ui_language";
const SEARCHES_KEY = "rais_recent_searches";
const VIEWED_KEY = "rais_recently_viewed";

const ThemeLanguageContext = createContext<ThemeLanguageContextValue | null>(
  null,
);

export function ThemeLanguageProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<AppThemeMode>(() => {
    if (typeof window === "undefined") return "light";
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  });

  const [language, setLanguageState] = useState<PreferredLanguage>(() => {
    if (typeof window === "undefined") return "en";
    const saved = window.localStorage.getItem(LANG_KEY);
    return saved === "te" || saved === "hi" ? saved : "en";
  });

  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const parsed = JSON.parse(
        window.localStorage.getItem(SEARCHES_KEY) || "[]",
      ) as string[];
      return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
    } catch {
      return [];
    }
  });

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const parsed = JSON.parse(
        window.localStorage.getItem(VIEWED_KEY) || "[]",
      ) as string[];
      return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.setAttribute("data-theme", "dark");
    } else {
      root.classList.remove("dark");
      root.setAttribute("data-theme", "light");
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "dark" ? "#05070C" : "#F4F4F2");
    }
    window.localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const setTheme = useCallback((mode: AppThemeMode) => {
    setThemeState(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === "light" ? "dark" : "light"));
  }, []);

  const setLanguage = useCallback((lang: PreferredLanguage) => {
    setLanguageState(lang);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LANG_KEY, lang);
    }
  }, []);

  const addRecentSearch = useCallback((q: string) => {
    const clean = q.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 6);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(SEARCHES_KEY, JSON.stringify(next));
      }
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(SEARCHES_KEY);
    }
  }, []);

  const trackProductView = useCallback(
    (productId: string, isLoggedIn: boolean) => {
      setRecentlyViewedIds((prev) => {
        const next = [
          productId,
          ...prev.filter((id) => id !== productId),
        ].slice(0, 8);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(VIEWED_KEY, JSON.stringify(next));
        }
        return next;
      });
      if (isLoggedIn) {
        void recordRecentlyViewedItem(productId).catch(() => {});
      }
    },
    [],
  );

  return (
    <ThemeLanguageContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        language,
        setLanguage,
        t: UI_TRANSLATIONS[language],
        recentSearches,
        addRecentSearch,
        clearRecentSearches,
        recentlyViewedIds,
        trackProductView,
      }}
    >
      {children}
    </ThemeLanguageContext.Provider>
  );
}

export function useThemeLanguage(): ThemeLanguageContextValue {
  const ctx = useContext(ThemeLanguageContext);
  if (!ctx) {
    throw new Error(
      "useThemeLanguage must be used within ThemeLanguageProvider",
    );
  }
  return ctx;
}
