import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        app: {
          background: "var(--background)",
          foreground: "var(--foreground)",
          surface: "var(--surface)",
          muted: "var(--muted)",
          border: "var(--border)",
          primary: "var(--primary)",
          success: "var(--success)",
          warning: "var(--warning)",
          danger: "var(--danger)",
          info: "var(--info)"
        }
      },
      borderRadius: {
        app: "var(--radius-md)"
      },
      boxShadow: {
        app: "var(--shadow-sm)",
        "app-md": "var(--shadow-md)"
      }
    }
  },
  plugins: []
};

export default config;
