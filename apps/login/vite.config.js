import { defineConfig, loadEnv } from "vite";

// The portal lives under /AwasVikas/ (behind the load balancer it shares one address with other projects).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  // `npm run dev:login` signs in against the pre-production portal, like the dashboard's map proxy. The session cookie is
  // then stored for "localhost" and is also sent by the dashboard dev server. Override: VITE_DEV_AUTH_TARGET=...
  const authTarget = env.VITE_DEV_AUTH_TARGET?.trim() || "https://27.100.38.133";
  return {
    base: "/AwasVikas/",
    server: { proxy: { "/AwasVikas/api": { target: authTarget, changeOrigin: true } } },
  };
});
