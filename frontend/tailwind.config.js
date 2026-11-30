/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      boxShadow: { soft: "0 1px 2px rgb(16 24 47 / 0.04), 0 8px 24px -8px rgb(16 24 47 / 0.12)", lift: "0 2px 4px rgb(16 24 47 / 0.06), 0 20px 40px -12px rgb(16 24 47 / 0.22)" },
      fontFamily: { sans: ["Inter", "Segoe UI", "system-ui", "sans-serif"], display: ["Georgia", "Cambria", "Times New Roman", "serif"] },
      colors: {
        lab: { ink: "#0f1b2d", accent: "#2563eb", glow: "#f59e0b", ok: "#059669", warn: "#b45309", bad: "#dc2626" },
        // Design tokens (see src/styles/index.css for the CSS-variable versions)
        ink: { 950: "#070b14", 900: "#0b1220", 800: "#111a2e", 700: "#1c2740", 600: "#2a3654", 400: "#7d8aa6" },
        paper: { DEFAULT: "#f6f1e7", 2: "#ece4d4", line: "#d9cdb6" },
        warm: "#f5efe6",
        // Platform (homepage / hubs) tokens
        brand: { night: "#10182F", deep: "#17264A", blue: "#2563EB", cyan: "#35C8E8", amber: "#FFC857", mist: "#F5F7FC", text: "#18233D", muted: "#5B6785", line: "#E2E7F2" },
        world: "rgb(var(--world-accent) / <alpha-value>)",
        world2: "rgb(var(--world-accent-2) / <alpha-value>)",
      },
    },
  },
  plugins: [],
};
