import data from "./languages.json";

export interface LanguageInfo {
  code: string;
  tatoeba: string;
  name: string;
  nativeName: string;
  icon?: string;
}

export const languages: LanguageInfo[] = data.languages;

export function languageInfo(code: string): LanguageInfo {
  return languages.find((l) => l.code === code) ?? { code, tatoeba: code, name: code, nativeName: code };
}
