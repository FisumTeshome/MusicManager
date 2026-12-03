/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "'Plus Jakarta Sans'", "system-ui", "sans-serif"],
        display: ["'Plus Jakarta Sans'", "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        background: "var(--bg)",
        surface: "var(--surface)",
        "surface-elevated": "var(--surface-elevated)",
        "surface-hover": "var(--surface-hover)",
        foreground: "var(--fg)",
        muted: "var(--muted)",
        border: "var(--border)",
        accent: "var(--accent)",
        "accent-hover": "var(--accent-hover)",
        "accent-fg": "var(--accent-fg)",
        danger: "var(--danger)",
      },
      keyframes: {
        eq1: {
          "0%, 100%": { height: "25%" },
          "50%": { height: "100%" },
        },
        eq2: {
          "0%, 100%": { height: "90%" },
          "50%": { height: "30%" },
        },
        eq3: {
          "0%, 100%": { height: "45%" },
          "50%": { height: "85%" },
        },
      },
      animation: {
        eq1: "eq1 0.8s ease-in-out infinite",
        eq2: "eq2 0.65s ease-in-out infinite",
        eq3: "eq3 0.95s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
