import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), tailwindcss()],
    server: {
      // Requests to /api go to the Express backend, so the browser sees one origin (no CORS needed in development).
      proxy: {
        "/api": { target: env.BACKEND_URL || "http://localhost:5001", changeOrigin: true },
      },
    },
  };
});
