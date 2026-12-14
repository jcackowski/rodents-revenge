/// <reference types="vite-plugin-pwa/vanillajs" />
import { registerSW } from "virtual:pwa-register";

/**
 * Registers the service worker, which keeps the game working offline. A new version downloads in the
 * background and is switched to only when `canReload` says so (on the title screen), or the next time
 * `applyWaitingUpdate` is called there.
 */
let waiting = false;
let update: ((reload?: boolean) => Promise<void>) | null = null;

export function registerPwa(canReload: () => boolean): void {
  if (!("serviceWorker" in navigator)) return;
  update = registerSW({
    onNeedRefresh() {
      waiting = true;
      if (canReload()) applyWaitingUpdate();
    },
  });
}

export function applyWaitingUpdate(): void {
  if (waiting && update) void update(true);
}
