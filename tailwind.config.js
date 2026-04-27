/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // ── Deep navy for dark mode backgrounds ─────────────────────────────
        navy: {
          950: "#060D1A",
          900: "#0A1525",
          850: "#0D1B2E",
          800: "#102035",
          750: "#142740",
          700: "#172C47",
          650: "#1B3350",
          600: "#1F3A5C",
          500: "#2C5278",
          400: "#3D6A94",
          300: "#5585AD",
          200: "#7DACC8",
        },
        // ── Teal – primary accent, UMSA-adjacent ───────────────────────────
        teal: {
          300: "#8FD8CE",
          400: "#66C9BC",
          500: "#44B8A8",   // main accent
          600: "#33A396",
          700: "#27887C",
        },
        // ── Warm cream for light mode ────────────────────────────────────────
        cream: {
          50:  "#FAF8F4",
          100: "#F4F0E8",
          200: "#ECE6D8",
          300: "#E2D9C6",
          400: "#D5C9B0",
          500: "#C4B598",
        },
        // ── Institutional red (UMSA) used for badges / alerts ───────────────
        umsa: {
          red:    "#C0372A",
          redSoft:"#E05A4D",
          gold:   "#C9A84C",
        },
      },

      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "'DM Sans'", "ui-sans-serif", "system-ui", "sans-serif"],
      },

      keyframes: {
        fadeUp: {
          "0%":   { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)"    },
        },
        fadeIn: {
          "0%":   { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideLeft: {
          "0%":   { opacity: "0", transform: "translateX(-10px)" },
          "100%": { opacity: "1", transform: "translateX(0)"     },
        },
        dotBounce: {
          "0%, 100%": { transform: "translateY(0)",    opacity: "0.4" },
          "50%":      { transform: "translateY(-6px)", opacity: "1"   },
        },
        shimmer: {
          "0%":   { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0"  },
        },
      },

      animation: {
        "fade-up":   "fadeUp 0.28s ease-out both",
        "fade-in":   "fadeIn 0.2s ease-out both",
        "slide-left":"slideLeft 0.25s ease-out both",
        "dot":       "dotBounce 1.3s ease-in-out infinite",
      },

      boxShadow: {
        "glow-teal": "0 0 22px rgba(68,184,168,0.18)",
        "card-dark": "0 4px 28px rgba(0,0,0,0.45)",
        "card-light":"0 2px 14px rgba(0,0,0,0.07)",
        "header":    "0 1px 0 rgba(0,0,0,0.06)",
        "ring-teal": "0 0 0 3px rgba(68,184,168,0.2)",
      },
    },
  },
  plugins: [],
};