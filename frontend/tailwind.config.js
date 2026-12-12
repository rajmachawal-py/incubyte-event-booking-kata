/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Inter"', "system-ui", "sans-serif"],
        sans: ['"Inter"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: "var(--bg-canvas)",
        surface: "var(--bg-surface)",
        ink: "var(--text-primary)",
        muted: "var(--text-secondary)",
        brand: {
          DEFAULT: "var(--accent-primary)",
          hover: "var(--accent-primary-hover)",
          soft: "var(--accent-primary-soft)",
        },
      },
      keyframes: {
        "fade-slide-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "modal-pop": {
          "0%": { opacity: "0", transform: "scale(0.95) translateY(4px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        "backdrop-fade": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
      animation: {
        "fade-slide-up": "fade-slide-up 240ms cubic-bezier(0.16, 1, 0.3, 1) both",
        "modal-pop": "modal-pop 200ms cubic-bezier(0.16, 1, 0.3, 1) both",
        "backdrop-fade": "backdrop-fade 180ms ease-out both",
      },
    },
  },
  plugins: [],
};
