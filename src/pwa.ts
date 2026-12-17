import { useCallback, useEffect, useState } from "react";

/**
 * Offline support and "install the app" helpers.
 *
 * Nothing here touches `window` or `navigator` when the module is imported,
 * so it is safe to import in tests and during server-side tooling.
 */

/** The event Chrome on Android (and desktop Chrome/Edge) fires when the app can be installed. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const hasWindow = () => typeof window !== "undefined" && typeof navigator !== "undefined";

/**
 * Registers public/sw.js so the app opens offline. Only runs in production
 * builds: in `npm run dev` a service worker would serve stale files.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !hasWindow() || !("serviceWorker" in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch((err: unknown) => {
      console.warn("Service worker registration failed", err);
    });
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

/** True when the app runs as an installed app (home screen / standalone window). */
export function isStandalone(): boolean {
  if (!hasWindow()) return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const displayStandalone =
    typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches;
  return iosStandalone || displayStandalone;
}

/**
 * True on iPhone and iPad (including iPadOS, which reports itself as a Mac).
 * Safari there has no install prompt, so the UI should explain
 * "Share › Add to Home Screen" instead.
 */
export function isIos(): boolean {
  if (!hasWindow()) return false;
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return /Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
}

export interface InstallPrompt {
  /** The browser offered an install prompt (Chrome on Android, desktop Chrome/Edge). */
  canInstall: boolean;
  /** Shows the browser's install dialog. Does nothing when `canInstall` is false. */
  install: () => Promise<void>;
  /** The app is installed, or already running as an installed app. */
  installed: boolean;
}

/** React hook that captures the browser's install prompt so the app can show its own button. */
export function useInstallPrompt(): InstallPrompt {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(() => isStandalone());

  useEffect(() => {
    if (!hasWindow()) return;
    const onBeforeInstall = (event: Event) => {
      event.preventDefault(); // keep the event so our own button can show the prompt
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    // A prompt can only be used once.
    setDeferred(null);
    if (choice.outcome === "accepted") setInstalled(true);
  }, [deferred]);

  return { canInstall: deferred !== null && !installed, install, installed };
}
