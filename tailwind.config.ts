import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}", "./static-demo/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1.25rem", screens: { "2xl": "1280px" } },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "var(--font-deva)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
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
        card: "0 1px 2px rgba(15,61,62,0.04), 0 1px 1px rgba(15,61,62,0.03)",
        lift: "0 10px 30px -12px rgba(15,61,62,0.25)",
      },
      keyframes: {
        "pin-drop": { "0%": { transform: "translateY(-18px)", opacity: "0" }, "100%": { transform: "translateY(0)", opacity: "1" } },
      },
      animation: { "pin-drop": "pin-drop 0.35s ease-out" },
    },
  },
  plugins: [animate],
};

export default config;
