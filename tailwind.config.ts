import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}", "./static-demo/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1.25rem", screens: { "2xl": "1280px" } },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "var(--font-deva)", "var(--font-kannada)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-deva)", "var(--font-kannada)", "var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        brand: {
          50: "#ECF5F4",
          100: "#D2E8E6",
          200: "#A6D0CC",
          300: "#6FB0AA",
          400: "#3E8A84",
          500: "#1F6B66",
          600: "#15514F",
          700: "#0F3D3E",
          800: "#0B2E2F",
          900: "#071F20",
        },
        alabaster: "#F8FAFC",
        clear: { DEFAULT: "#047857", soft: "#ECFDF5", ring: "#A7F3D0" },
        action: { DEFAULT: "#B45309", soft: "#FFFBEB", ring: "#FDE68A" },
        flag: { DEFAULT: "#B91C1C", soft: "#FEF2F2", ring: "#FECACA" },
      },
      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 2px)", sm: "calc(var(--radius) - 4px)" },
      boxShadow: {
        card: "0 1px 2px rgba(15,23,42,0.04), 0 1px 1px rgba(15,23,42,0.03)",
        lift: "0 10px 30px -12px rgba(15,61,62,0.25)",
        glass: "0 1px 0 rgba(255,255,255,0.6) inset, 0 20px 50px -20px rgba(15,61,62,0.35), 0 2px 6px rgba(15,23,42,0.06)",
      },
      keyframes: {
        "pin-drop": { "0%": { transform: "translateY(-18px)", opacity: "0" }, "100%": { transform: "translateY(0)", opacity: "1" } },
        "pulse-ring": { "0%": { transform: "scale(1)", opacity: "0.55" }, "100%": { transform: "scale(1.6)", opacity: "0" } },
        float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-6px)" } },
        "pulse-crimson": { "0%": { boxShadow: "0 0 0 0 rgba(185,28,28,0.45)" }, "70%": { boxShadow: "0 0 0 10px rgba(185,28,28,0)" }, "100%": { boxShadow: "0 0 0 0 rgba(185,28,28,0)" } },
      },
      animation: {
        "pin-drop": "pin-drop 0.35s ease-out",
        "pulse-ring": "pulse-ring 1.6s cubic-bezier(0.2,0.6,0.4,1) infinite",
        float: "float 5s ease-in-out infinite",
        "pulse-crimson": "pulse-crimson 1.8s ease-out infinite",
      },
    },
  },
  plugins: [animate],
};

export default config;
