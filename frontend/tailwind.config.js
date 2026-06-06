/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        base: {
          900: "#05070a",
          800: "#0a0f14",
          700: "#111820",
          600: "#1a232e",
        },
        // Emerald-green primary that fades toward blue (matches the fluid
        // green→blue gradient theme).
        accent: {
          DEFAULT: "#10b981",
          glow: "#34d399",
        },
        accent2: {
          DEFAULT: "#3b82f6",
          glow: "#60a5fa",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      keyframes: {
        "fluid-1": {
          "0%, 100%": { transform: "translate(0, 0) scale(1)" },
          "33%": { transform: "translate(6%, -8%) scale(1.15)" },
          "66%": { transform: "translate(-5%, 6%) scale(0.95)" },
        },
        "fluid-2": {
          "0%, 100%": { transform: "translate(0, 0) scale(1)" },
          "33%": { transform: "translate(-8%, 5%) scale(1.1)" },
          "66%": { transform: "translate(7%, -6%) scale(0.9)" },
        },
        "float-up": {
          "0%": { transform: "translateY(0)", opacity: "0" },
          "10%": { opacity: "0.6" },
          "100%": { transform: "translateY(-120px)", opacity: "0" },
        },
      },
      animation: {
        "fluid-1": "fluid-1 18s ease-in-out infinite",
        "fluid-2": "fluid-2 22s ease-in-out infinite",
        "float-up": "float-up 9s linear infinite",
      },
    },
  },
  plugins: [],
};
