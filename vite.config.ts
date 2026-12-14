import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const PLUM = "#2b1b3a";

export default defineConfig({
  server: {
    host: true,
    port: 5300,
    strictPort: true,
  },
  plugins: [
    VitePWA({
      // An update waits until the player taps Refresh on the menus' update banner (src/pwa.ts), so it never
      // reloads by itself.
      registerType: "prompt",
      injectRegister: false,
      // The workbox globPatterns below already precache every icon.
      includeManifestIcons: false,
      manifest: {
        id: "/",
        name: "Whisker Trap",
        short_name: "Whisker Trap",
        description: "Push crates to trap the cats, then eat the cheese.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "any",
        background_color: PLUM,
        theme_color: PLUM,
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{html,js,css,png}"],
        // Only link previews fetch the share image; players never need it offline.
        globIgnores: ["og-image.png"],
      },
    }),
  ],
});
