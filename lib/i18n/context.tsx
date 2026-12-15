"use client";

import * as React from "react";
import type { Lang, Localized } from "@/lib/types/domain";
import { DICTIONARIES, type DictKey } from "./dictionaries";

export const LANGS: { code: Lang; label: string; htmlLang: string }[] = [
  { code: "en", label: "English", htmlLang: "en-IN" },
  { code: "mr", label: "मराठी", htmlLang: "mr-IN" },
  { code: "hi", label: "हिन्दी", htmlLang: "hi-IN" },
  { code: "kn", label: "ಕನ್ನಡ", htmlLang: "kn-IN" },
];

interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: DictKey) => string;
  /** Pick the current-language string from a Localized object (falls back to English). */
  L: (value: Localized | undefined) => string;
}

const I18nContext = React.createContext<I18nValue | null>(null);
const STORAGE_KEY = "zc.lang";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<Lang>("en");

  React.useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "mr" || saved === "hi" || saved === "kn") setLangState(saved);
  }, []);

  React.useEffect(() => {
    document.documentElement.lang = LANGS.find((l) => l.code === lang)?.htmlLang ?? "en-IN";
  }, [lang]);

  const setLang = React.useCallback((l: Lang) => {
    setLangState(l);
    window.localStorage.setItem(STORAGE_KEY, l);
  }, []);

  const value = React.useMemo<I18nValue>(
    () => ({
      lang,
      setLang,
      t: (key) => DICTIONARIES[lang][key] ?? DICTIONARIES.en[key] ?? key,
      L: (v) => (v ? v[lang] ?? v.en : ""),
    }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = React.useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
