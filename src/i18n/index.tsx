import { createContext, useContext, type ReactNode } from "react";
import { en, type MessageKey, type Messages } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { de } from "./de";
import { pt } from "./pt";
import { hi } from "./hi";
import { languageInfo } from "../course/languages";

export type { MessageKey, Messages };

/** Interface languages, keyed by language code. Add a file and a line here to translate the app. */
export const locales: Record<string, Messages> = { en, es, fr, de, pt, hi };
export const UI_LANGUAGES = Object.keys(locales);

export type Vars = Record<string, string | number>;

export function translate(lang: string, key: MessageKey, vars?: Vars): string {
  const text = locales[lang]?.[key] ?? en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (all, name: string) => (vars && name in vars ? String(vars[name]) : all));
}

/** Picks the interface language: the setting, then "I speak", then the browser, then English. */
export function pickUiLanguage(setting: string, native: string | null, browser: string): string {
  for (const code of [setting, native ?? "", browser]) if (code && code in locales) return code;
  return "en";
}

const LangContext = createContext("en");

export function I18nProvider({ lang, children }: { lang: string; children: ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export interface Translator {
  (key: MessageKey, vars?: Vars): string;
  lang: string;
}

export function useT(): Translator {
  const lang = useContext(LangContext);
  const t = ((key: MessageKey, vars?: Vars) => translate(lang, key, vars)) as Translator;
  t.lang = lang;
  return t;
}

/** A language's name in the interface language, e.g. "italiano" in Spanish. Falls back to English. */
export function languageName(code: string, uiLang: string): string {
  try {
    const name = new Intl.DisplayNames([uiLang], { type: "language" }).of(code);
    if (name && name !== code) return name.charAt(0).toLocaleUpperCase(uiLang) + name.slice(1);
  } catch {
    /* older browsers without Intl.DisplayNames */
  }
  return languageInfo(code).name;
}

/** Formats a number for the interface language (e.g. Hindi digits stay Latin for readability). */
export function formatNumber(n: number, uiLang: string): string {
  try {
    return new Intl.NumberFormat(uiLang === "hi" ? "hi-IN-u-nu-latn" : uiLang).format(n);
  } catch {
    return String(n);
  }
}
