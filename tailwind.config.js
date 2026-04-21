/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // ── UMSA / FCPN Institutional Palette ─────────────────────────────
        umsa: {
          // Deep navy backgrounds (portal tonos oscuros)
          900: "#0d1520",   // Darkest background
          800: "#0f1720",   // Page background (dark mode)
          700: "#151e2b",   // Chat area background
          600: "#1a2332",   // Panel background
          500: "#1e2d3f",   // Message bubble / card
          400: "#2a3a4e",   // Borders & dividers
          300: "#3d5168",   // Muted text / icons

          // Institutional green-teal (accento principal UMSA)
          teal:        "#6BBBAE",   // Primary accent
          tealDark:    "#5aaa9d",   // Hover state
          tealLight:   "#8dd0c5",   // Light variant
          tealMuted:   "#6BBBAE22", // Transparent fill

          // Contraste / texto
          white:  "#ffffff",
          silver: "#c8d6e5",
          muted:  "#7a8fa6",
          dim:    "#4a5f74",
        },
      },
      fontFamily: {
        sans: ["DM Sans", "Segoe UI", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.25rem",
      },
      animation: {
        bounce: "bounce 1s infinite",
        "fade-in": "fadeIn 0.2s ease-out",
        "slide-up": "slideUp 0.25s ease-out",
      },
      keyframes: {
        fadeIn: {
          "0%":   { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%":   { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      boxShadow: {
        "umsa-glow": "0 0 20px 0 rgba(107, 187, 174, 0.15)",
        "card-dark":  "0 4px 24px 0 rgba(0, 0, 0, 0.4)",
        "card-light": "0 4px 16px 0 rgba(0, 0, 0, 0.08)",
      },
    },
  },
  plugins: [],
};
