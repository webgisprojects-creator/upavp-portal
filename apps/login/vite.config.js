import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  // `npm run dev:login` signs in against the pre-production portal, like the dashboard's /geoserver proxy. The session cookie
  // is then stored for "localhost" and is also sent by the dashboard dev server. Override: VITE_DEV_AUTH_TARGET=...
  const authTarget = env.VITE_DEV_AUTH_TARGET?.trim() || "http://27.100.38.131:8070";
  return {
    server: { proxy: { "/api": { target: authTarget, changeOrigin: true } } },
  };
});
