

import type { Config } from "tailwindcss";

function withOpacity(varName: string) {
  return `rgb(var(${varName}) / <alpha-value>)`;
}

const config: Config = {
  darkMode: "class",

  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],

  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "Inter",
          "system-ui",
          "sans-serif",
        ],

        display: [
          "var(--font-inter)",
          "Inter",
          "system-ui",
          "sans-serif",
        ],
      },

      colors: {
        paper: withOpacity("--color-paper"),
        paperCard: withOpacity("--color-paper-card"),
        paperMuted: withOpacity("--color-paper-muted"),

        ink: withOpacity("--color-ink"),
        inkSoft: withOpacity("--color-ink-soft"),
        inkFaint: withOpacity("--color-ink-faint"),

        line: withOpacity("--color-line"),

        brand: withOpacity("--color-brand"),
        "brand-dark": withOpacity("--color-brand-dark"),
        brandSoft: withOpacity("--color-brand-soft"),

        shortlisted: withOpacity("--color-shortlisted"),
        shortlistedBg: withOpacity("--color-shortlisted-bg"),

        maybe: withOpacity("--color-maybe"),
        maybeBg: withOpacity("--color-maybe-bg"),

        rejected: withOpacity("--color-rejected"),
        rejectedBg: withOpacity("--color-rejected-bg"),
      },

      borderRadius: {
        card: "18px",
        control: "12px",
      },

      boxShadow: {
        soft:
          "0 1px 2px rgba(0,0,0,0.03), 0 8px 24px rgba(0,0,0,0.05)",

        softHover:
          "0 4px 12px rgba(0,0,0,0.06), 0 20px 45px rgba(0,0,0,0.10)",

        focus:
          "0 0 0 4px rgba(99,91,255,0.14)",

        brand:
          "0 8px 24px rgba(99,91,255,0.25)",
      },

      keyframes: {
        fadeIn: {
          "0%": {
            opacity: "0",
            transform: "translateY(6px)",
          },

          "100%": {
            opacity: "1",
            transform: "translateY(0)",
          },
        },

        shimmer: {
          "0%": {
            backgroundPosition: "-200% 0",
          },

          "100%": {
            backgroundPosition: "200% 0",
          },
        },

        slideUp: {
          "0%": {
            opacity: "0",
            transform: "translateY(12px)",
          },

          "100%": {
            opacity: "1",
            transform: "translateY(0)",
          },
        },
      },

      animation: {
        fadeIn: "fadeIn 0.3s ease-out",

        shimmer:
          "shimmer 1.8s linear infinite",

        slideUp:
          "slideUp 0.25s ease-out",
      },
    },
  },

  plugins: [],
};

export default config;