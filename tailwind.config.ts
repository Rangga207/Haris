import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Architectural Editorial Tokens
        ivory: "#E9E5DA",
        paper: "#F7F5EF",
        parchment: "#FCFBF8",
        burgundy: {
          DEFAULT: "#4A201D",
          hover: "#5D2B27",
          light: "#6E3530",
        },
        espresso: {
          DEFAULT: "#291916",
          light: "#3B2622",
        },
        stone: {
          DEFAULT: "#B9AD9B",
          soft: "#DDD5C8",
          deep: "#8C7F6E",
        },
        ink: "#211C19",
        taupe: "#5E5851",

        // Harmonized Core Aliases (preserving existing utility contracts)
        navy: {
          DEFAULT: "#291916",
          hover: "#1E110F",
          light: "#3D2622",
        },
        blue: {
          DEFAULT: "#4A201D",
          hover: "#5D2B27",
          light: "#6E3530",
        },
        sky: {
          DEFAULT: "#B9AD9B",
          hover: "#A59885",
          light: "#D2C8B8",
        },
        ice: {
          DEFAULT: "#D8D1C5",
          tint: "rgba(185, 173, 155, 0.28)",
        },
        canvas: "#E9E5DA",
        body: "#211C19",
        muted: "#5E5851",
        borderline: "#D8D1C5",

        // Restrained Operational Semantic Tokens (WCAG AA checked)
        semantic: {
          red: {
            DEFAULT: "#B4322A",
            light: "#FAE8E6",
            border: "#E7B3AF",
          },
          orange: {
            DEFAULT: "#B8531E",
            light: "#FBECE3",
            border: "#ECC0A6",
          },
          amber: {
            DEFAULT: "#9A6318",
            light: "#F8EEDB",
            border: "#E4C894",
          },
          green: {
            DEFAULT: "#2F6B4F",
            light: "#E8F2EC",
            border: "#B8D7C4",
          },
          info: {
            DEFAULT: "#2B5B84",
            light: "#E8EFF6",
            border: "#B9CEE0",
          },
          slate: {
            DEFAULT: "#5E5851",
            light: "#EAE5DC",
            border: "#D1C9BC",
          },
        },
      },
      fontFamily: {
        sans: ["var(--font-manrope)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
      boxShadow: {
        editorial: "0 1px 2px rgba(33, 28, 25, 0.05), 0 8px 24px -12px rgba(41, 25, 22, 0.12)",
        "editorial-lg": "0 4px 12px rgba(33, 28, 25, 0.06), 0 20px 44px -18px rgba(41, 25, 22, 0.18)",
      },
    },
  },
  plugins: [],
};
export default config;
