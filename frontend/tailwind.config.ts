import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#18302f",
        muted: "#6d7f7b",
        paper: "#f6f7f3",
        line: "#e5eae5",
        forest: "#246b59",
        mint: "#e5f3ed",
      },
      boxShadow: {
        card: "0 16px 42px rgba(29, 61, 52, 0.07)",
      },
    },
  },
  plugins: [],
};

export default config;
