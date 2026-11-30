/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Local dev only: forward /api to a locally running FastAPI.
    proxy: { "/api": process.env.API_PROXY_TARGET ?? "http://127.0.0.1:8000" },
  },
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        // React and the shared helpers get their own chunk. Otherwise Rollup puts them inside the 3D chunk, and pages
        // without 3D (home, subject pages) would download the whole 3D engine to get React.
        manualChunks(id) {
          const n = id.split("\\").join("/");
          if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run\/router|zustand|use-sync-external-store)\//.test(n) || n.includes("vite/preload-helper") || n.includes("commonjsHelpers")) return "react";
          if (n.includes("node_modules/three/")) return "three";
          if (/node_modules\/(@react-three|three-stdlib|three-mesh-bvh|troika|maath|camera-controls)/.test(n)) return "r3f";
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    // tests never use the address in a developer's frontend/.env
    env: { VITE_API_BASE_URL: "" },
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: { include: ["src/**"], exclude: ["src/test/**", "**/*.test.*", "src/content/**"], reporter: ["text-summary", "json-summary"] },
    setupFiles: ["./src/test/setup.ts"],
  },
});
