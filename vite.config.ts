import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  // Ports come from .env, so the dev server never collides with other local servers.
  const env = loadEnv(mode, process.cwd(), "");
  const port = Number(env.DEV_PORT ?? 5300);
  return {
    plugins: [react(), tailwindcss()],
    // The calculation workers import the sheet as modules.
    worker: { format: "es" },
    // Formulas are plain functions whose code the page shows: the build keeps it as written.
    build: { minify: false, target: "esnext" },
    server: { port, strictPort: true },
    preview: { port: Number(env.PREVIEW_PORT ?? port + 1), strictPort: true },
  };
});
