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
      output: { manualChunks: { three: ["three"], r3f: ["@react-three/fiber", "@react-three/drei"] } },
    },
  },
  test: {
    environment: "jsdom",
    // tests never use the address in a developer's frontend/.env
    env: { VITE_API_BASE_URL: "" },
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
