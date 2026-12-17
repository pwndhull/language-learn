import { useEffect, useState } from "react";

/** A value kept in the browser's localStorage, so choices survive reloads without an account. */
export function useStoredState(key: string, initial: string): [string, (v: string) => void] {
  const [value, setValue] = useState(() => {
    try {
      return localStorage.getItem(key) ?? initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* storage unavailable (private mode): keep the choice for this visit only */
    }
  }, [key, value]);
  return [value, setValue];
}

/** Best guess at the learner's language from the browser, e.g. "en-AU" -> "en". */
export function browserLanguage(): string {
  return (typeof navigator !== "undefined" ? navigator.language : "en").split("-")[0].toLowerCase();
}
