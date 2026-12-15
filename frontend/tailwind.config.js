/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          "system-ui",
          "sans-serif",
        ],
        mono: [
          '"JetBrains Mono"',
          '"SF Mono"',
          "ui-monospace",
          "SFMono-Regular",
          "monospace",
        ],
      },
      colors: {
        apple: {
          blue: "#0071E3",
          blueHover: "#0062C4",
          bg: "#F5F5F7",
          card: "#FFFFFF",
          border: "#E5E5EA",
          ink: "#1D1D1F",
          muted: "#6E6E73",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,0,0,0.03), 0 4px 16px rgba(0,0,0,0.03)",
        cardHover: "0 2px 6px rgba(0,0,0,0.05), 0 8px 24px rgba(0,0,0,0.05)",
      },
    },
  },
  plugins: [],
};
