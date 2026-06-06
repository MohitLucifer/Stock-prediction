/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Deep purple/indigo base (matches the dark violet backdrop).
        base: {
          900: "#0e0820",
          800: "#160d2e",
          700: "#20143f",
          600: "#2c1d52",
        },
        // Warm primary: orange → pink. accent2 = purple/violet.
        accent: {
          DEFAULT: "#f97316",
          glow: "#fb923c",
        },
        accent2: {
          DEFAULT: "#d946ef",
          glow: "#e879f9",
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
