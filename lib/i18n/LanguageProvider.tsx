


"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  translations,
  type Language,
  type TranslationKey,
} from "./translations";

type LanguageContextType = {
  language: Language;
  setLanguage: (language: Language) => void;
  direction: "ltr" | "rtl";
  t: (key: TranslationKey) => string;
};

const STORAGE_KEY = "hr-portal-language";

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined
);

function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "fr" || value === "ar";
}

export function LanguageProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [language, setLanguageState] = useState<Language>("en");
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    try {
      const savedLanguage = window.localStorage.getItem(STORAGE_KEY);

      if (isLanguage(savedLanguage)) {
        setLanguageState(savedLanguage);
      }
    } catch (error) {
      console.warn("Could not load saved language:", error);
    } finally {
      setInitialized(true);
    }
  }, []);

  const setLanguage = useCallback((nextLanguage: Language) => {
    if (!isLanguage(nextLanguage)) return;

    setLanguageState(nextLanguage);

    try {
      window.localStorage.setItem(STORAGE_KEY, nextLanguage);
    } catch (error) {
      console.warn("Could not save language:", error);
    }
  }, []);

  const direction: "ltr" | "rtl" =
    language === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    if (!initialized) return;

    document.documentElement.lang = language;
    document.documentElement.dir = direction;
  }, [language, direction, initialized]);

  const t = useCallback(
    (key: TranslationKey): string => {
      return translations[language][key] ?? translations.en[key] ?? key;
    },
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      direction,
      t,
    }),
    [language, setLanguage, direction, t]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error(
      "useLanguage must be used within a LanguageProvider"
    );
  }

  return context;
}