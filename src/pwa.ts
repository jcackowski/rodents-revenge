/// <reference types="vite-plugin-pwa/vanillajs" />
import { registerSW } from "virtual:pwa-register";

/** How often an open game checks for a newer deploy, besides when it regains focus or becomes visible. */
const POLL_MS = 60 * 60 * 1000;

let update: ((reload?: boolean) => Promise<void>) | null = null;
let ready = false;

/**
 * Registers the service worker, which keeps the game working offline. A new version downloads in the
 * background and `onUpdateReady` is called once it is ready; it is switched to only when `reloadToUpdate`
 * is called, so the game never reloads by itself.
 */
export function registerPwa(onUpdateReady: () => void): void {
  if (!("serviceWorker" in navigator)) return;
  update = registerSW({
    onNeedRefresh() {
      ready = true;
      onUpdateReady();
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => {
        if (!ready && navigator.onLine) registration.update().catch(() => {});
      };
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check();
      });
      window.addEventListener("focus", check);
      setInterval(check, POLL_MS);
    },
  });
}

/**
 * Switches to the downloaded version and reloads the page once it is active. The reload is done here as well
 * because the library only reloads when the page's controller changes, and a page opened before the service
 * worker was first installed has no controller. Such a page doesn't hold the new version back either, so it
 * may already be active with nothing waiting.
 */
export async function reloadToUpdate(): Promise<void> {
  if (!ready || !update) return;
  const worker = (await navigator.serviceWorker.getRegistration())?.waiting;
  if (!worker) {
    location.reload();
    return;
  }
  worker.addEventListener("statechange", () => {
    if (worker.state === "activated") location.reload();
  });
  await update(true);
}
