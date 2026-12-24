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

const CHOICES: readonly { lang: Lang; label: string }[] = [
  { lang: "bn", label: "বাংলা" },
  { lang: "en", label: "English" },
];

export function LanguageSwitch() {
  const { lang, setLang, tr } = useLanguage();
  return (
    <div role="group" aria-label={tr("language.label")} className="flex gap-1">
      {CHOICES.map((choice) => (
        <button
          key={choice.lang}
          type="button"
          lang={choice.lang}
          aria-pressed={lang === choice.lang}
          onClick={() => setLang(choice.lang)}
          className={`min-h-11 px-2 text-sm underline-offset-8 ${
            lang === choice.lang ? "font-semibold text-accent underline decoration-2" : "text-muted hover:text-ink"
          }`}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}
