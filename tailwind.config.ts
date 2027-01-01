import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: {
        DEFAULT: "1rem",
        sm: "1.5rem",
        lg: "2rem",
      },
      screens: {
        xl: "1280px",
        "2xl": "1280px",
      },
    },
    extend: {
      colors: {
        primary: {
          DEFAULT: "var(--color-accent)",
          hover: "var(--color-accent-2)",
          light: "var(--color-accent-soft)",
          foreground: "var(--color-accent-ink)",
        },
        paper: "var(--color-paper)",
        sheet: "var(--color-sheet)",
        ink: "var(--color-ink)",
        rule: "var(--color-rule)",
        ring: "var(--color-focus)",
      },
      fontFamily: {
        display: ["var(--font-display)"],
        sans: ["var(--font-body)"],
        mono: ["var(--font-outlier)"],
        devanagari: ["var(--font-devanagari)"],
      },
    },
  },
  plugins: [],
};
export default config;
