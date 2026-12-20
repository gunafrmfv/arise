import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        void: "var(--void)",
        abyss: "var(--abyss)",
        panel: "var(--panel)",
        edge: "var(--panel-edge)",
        sys: "var(--sys-blue)",
        bright: "var(--sys-bright)",
        deep: "var(--sys-deep)",
        hi: "var(--text-hi)",
        mid: "var(--text-mid)",
        low: "var(--text-low)",
        approve: "var(--approve)",
        revise: "var(--revise)",
        reject: "var(--reject)",
        monarch: "var(--monarch)",
        gate: "var(--gate)",
      },
      fontFamily: {
        system: ["Rajdhani", "Inter", "sans-serif"],
        body: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
