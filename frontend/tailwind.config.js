/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Inter", "Segoe UI", "system-ui", "sans-serif"] },
      colors: {
        lab: { ink: "#0f1b2d", accent: "#2563eb", glow: "#f59e0b", ok: "#059669", warn: "#b45309", bad: "#dc2626" },
      },
    },
  },
  plugins: [],
};
