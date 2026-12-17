/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Warm sunset orange scale (brand-500 is the primary accent #F97316)
        brand: {
          50: "#FFF7ED",
          100: "#FFEDD5",
          200: "#FED7AA",
          300: "#FDBA74",
          400: "#FB923C",
          500: "#F97316",
          600: "#EA580C",
          700: "#C2410C",
        },
        canvas: "#FFFBF7", // page background (warm alabaster)
        warm: "#FFF7ED", // soft panel background
        edge: "#F3E8DD", // warm hairline borders
        ink: "#1E293B", // primary text (deep charcoal)
        muted: "#64748B", // secondary text (slate)
      },
      fontFamily: {
        sans: [
          '"Century Gothic"',
          "Questrial",
          "Poppins",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
        mono: ['"JetBrains Mono"', '"Fira Code"', "Consolas", "monospace"],
      },
      // Slightly rounded everywhere: 8-10px on controls, never 0px and never fully round buttons.
      borderRadius: {
        md: "8px",
        lg: "10px",
        xl: "12px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(194, 65, 12, 0.05), 0 6px 20px rgba(194, 65, 12, 0.05)",
        pop: "0 10px 30px rgba(194, 65, 12, 0.14), 0 2px 6px rgba(30, 41, 59, 0.06)",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
        indeterminate: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(350%)" },
        },
        softpulse: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.45" },
        },
      },
      animation: {
        shimmer: "shimmer 2.2s linear infinite",
        indeterminate: "indeterminate 1.3s ease-in-out infinite",
        softpulse: "softpulse 1.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
