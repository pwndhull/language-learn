import { useCallback, useSyncExternalStore } from "react";

/**
 * Small values kept in the browser's localStorage (no account needed), shared
 * live between every component that reads the same key and between tabs.
 */
const listeners = new Map<string, Set<() => void>>();
const memory = new Map<string, string>(); // fallback when storage is unavailable (private mode)

function read(key: string): string | null {
  try {
    const v = localStorage.getItem(key);
    if (v !== null) return v;
  } catch {
    /* storage unavailable */
  }
  return memory.get(key) ?? null;
}

function notify(key: string) {
  listeners.get(key)?.forEach((cb) => cb());
}

export function readStored(key: string): string | null {
  return typeof window === "undefined" ? null : read(key);
}

export function writeStored(key: string, value: string) {
  memory.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    /* keep the choice for this visit only */
  }
  notify(key);
}

function subscribe(key: string, cb: () => void) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key)!.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === key) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.get(key)!.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** A stored string value. `initial` is used until something is saved. */
export function useStoredState(key: string, initial: string): [string, (v: string) => void] {
  const value = useStoredValue(key) ?? initial;
  const set = useCallback((v: string) => writeStored(key, v), [key]);
  return [value, set];
}

/** Like useStoredState but returns null when nothing has been saved yet. */
export function useStoredValue(key: string): string | null {
  const sub = useCallback((cb: () => void) => subscribe(key, cb), [key]);
  return useSyncExternalStore(sub, () => read(key), () => null);
}

/** Best guess at the learner's language from the browser, e.g. "en-AU" -> "en". */
export function browserLanguage(): string {
  return (typeof navigator !== "undefined" ? navigator.language : "en").split("-")[0].toLowerCase();
}

export const NATIVE_KEY = "lingua-aperta.native";
export const LEARN_KEY = "lingua-aperta.learn";
export const SLOW_KEY = "speech-slow";
export const SLOW_RATE = 0.7;

/** The speech rate the learner picked (normal or slow). */
export function useSpeechRate(): [number, boolean, (slow: boolean) => void] {
  const [slow, setSlow] = useStoredState(SLOW_KEY, "0");
  return [slow === "1" ? SLOW_RATE : 1, slow === "1", (s) => setSlow(s ? "1" : "0")];
}
