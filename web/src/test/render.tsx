import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { LanguageProvider } from "@/components/Language";
import type { Lang } from "@/lib/api-types";
import { translate, type MessageKey, type MessageValues } from "@/lib/i18n";

/** Render inside the language provider, in English unless a test is about Bangla. */
export function renderApp(ui: ReactElement, lang: Lang = "en") {
  localStorage.setItem("shonchoy_language", JSON.stringify(lang));
  return { user: userEvent.setup(), ...render(<LanguageProvider>{ui}</LanguageProvider>) };
}

/** The English copy for a key, so tests follow the wording instead of repeating it. */
export const en = (key: MessageKey, values?: MessageValues) => translate("en", key, values);
