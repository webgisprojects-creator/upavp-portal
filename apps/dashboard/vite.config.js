import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// Served by nginx under /AwasVikas/dashboard/ (the login page redirects there). All portal addresses start with /AwasVikas/.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  // Where `npm run dev` sends map and sign-in requests. Default = the pre-production portal: it proxies the DEDICATED GeoServer
  // (read-only WMS/WFS/OWS only, with an edge cache), so local development sees exactly the layers and styles the live portal shows.
  // Do NOT point this at the shared GeoServer (162.245.218.6): it is busy with another portal and no longer receives our layer changes.
  // Override in apps/dashboard/.env.local: VITE_DEV_GEOSERVER_TARGET=https://host
  const portalTarget = env.VITE_DEV_GEOSERVER_TARGET?.trim() || "https://27.100.38.133";

  return {
    plugins: [react()],
    base: "/AwasVikas/dashboard/",
    server: {
      // Same-origin addresses like production, so the browser needs no CORS. The first matching entry wins.
      proxy: {
        // Sign-in is checked by the server that serves the map layers: sign in once with `npm run dev:login`.
        "/AwasVikas/api/auth": { target: portalTarget, changeOrigin: true },
        // The search/chart API (apps/server) on your PC. Start it with `npm run dev:server`; it serves /api/...
        "/AwasVikas/api": {
          target: env.VITE_DEV_API_TARGET?.trim() || "http://127.0.0.1:3001",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/AwasVikas/, ""),
        },
        "/AwasVikas/geoserver": { target: portalTarget, changeOrigin: true },
        "/AwasVikas/ortho": { target: portalTarget, changeOrigin: true },
      },
    },
  };
});
