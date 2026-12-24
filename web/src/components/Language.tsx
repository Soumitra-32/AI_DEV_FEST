"use client";

import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import type { Lang } from "@/lib/api-types";
import { useDeviceEntry, type DeviceEntry } from "@/lib/device-store";
import { DEFAULT_LANG, translate, type MessageKey, type MessageValues } from "@/lib/i18n";

const languageEntry: DeviceEntry<Lang> = {
  key: "shonchoy_language",
  parse: (raw) => (raw === "bn" || raw === "en" ? raw : null),
};

interface LanguageValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  tr: (key: MessageKey, values?: MessageValues) => string;
}

const LanguageContext = createContext<LanguageValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [saved, setLang] = useDeviceEntry(languageEntry);
  const lang = saved ?? DEFAULT_LANG;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<LanguageValue>(
    () => ({ lang, setLang, tr: (key, values) => translate(lang, key, values) }),
    [lang, setLang],
  );
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageValue {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage needs a LanguageProvider above it");
  return value;
}

const OTHER: Record<Lang, { lang: Lang; label: string }> = {
  bn: { lang: "en", label: "English" },
  en: { lang: "bn", label: "বাংলা" },
};

/** One button, named in the language it switches to, so whoever needs it can read it. */
export function LanguageSwitch() {
  const { lang, setLang } = useLanguage();
  const other = OTHER[lang];
  return (
    <button type="button" lang={other.lang} className="btn" onClick={() => setLang(other.lang)}>
      {other.label}
    </button>
  );
}
