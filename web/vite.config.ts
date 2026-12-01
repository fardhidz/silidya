import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// `vite build --mode native` => bundel untuk APK (Capacitor): tanpa service worker,
// karena aset sudah ada di dalam aplikasi dan SW hanya menambah risiko cache usang.
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    ...(mode === "native"
      ? []
      : [
          VitePWA({
            registerType: "autoUpdate",
            includeAssets: ["icon.svg", "icons/*.png"],
            manifest: {
              name: "Si Lidya 2.0",
              short_name: "Si Lidya",
              description: "Data & peta statistik BPS Kota Jakarta Timur.",
              lang: "id",
              display: "standalone",
              orientation: "any",
              theme_color: "#4f46e5",
              background_color: "#4338ca",
              categories: ["education", "utilities"],
              icons: [
                { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
                { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
                { src: "icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
                { src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
              ],
            },
            workbox: {
              cleanupOutdatedCaches: true,
              globPatterns: ["**/*.{js,css,html,svg,png,webmanifest}"],
              // Halaman peta (~4 MB, geometri SLS tertanam) terlalu besar untuk precache;
              // ia diambil saat menu Peta dibuka lalu disimpan di cache "data".
              globIgnores: ["peta/**"],
              // Jangan biarkan service worker mengganti halaman statis ini dengan index.html
              // aplikasi (penyebab menu Peta tampil "aplikasi di dalam aplikasi").
              navigateFallbackDenylist: [/^\/api\//, /^\/peta\//, /^\/map\//, /^\/content\//, /^\/data\//],
              runtimeCaching: [
                {
                  urlPattern: /\/(map|content|data|peta)\//,
                  handler: "StaleWhileRevalidate",
                  options: {
                    cacheName: "data",
                    cacheableResponse: { statuses: [0, 200] },
                    expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
                  },
                },
              ],
            },
          }),
        ]),
  ],
  build: { target: "es2020", chunkSizeWarningLimit: 1200 },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
}));
