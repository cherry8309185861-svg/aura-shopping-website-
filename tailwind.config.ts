import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        gold: {
          50: "#FCF9EE",
          100: "#F8F3DC",
          200: "#EFE4BA",
          300: "#E5D293",
          400: "#DBC16D",
          500: "#D4AF37",
          600: "#BA9524",
          700: "#917319",
          800: "#6B5313",
          900: "#4A390C",
        },
        obsidian: {
          950: "#070709",
          900: "#0C0D11",
          850: "#121319",
          800: "#1A1B24",
          750: "#222330",
          700: "#2D2F40",
          600: "#44465B",
        },
      },
      fontFamily: {
        serif: ["Georgia", "Cambria", "Times New Roman", "serif"],
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
