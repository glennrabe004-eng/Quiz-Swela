/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts}"],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        quizlet: {
          blue: "#4255ff",
          hover: "#423ed8",
          bg: "#f8f9fa",
          card: "#ffffff",
          text: "#1f2937",
          gray: "#6b7280",
          light: "#f3f4f6",
          border: "#e5e7eb",
          green: "#10b981",
          red: "#ef4444",
          // Dark mode extensions
          "dark-bg": "#0f1117",
          "dark-card": "#161b22",
          "dark-border": "#30363d",
          "dark-light": "#21262d",
          "dark-text": "#c9d1d9",
          "dark-gray": "#8b949e",
        }
      },
      fontFamily: {
        sans: ["'Inter'", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 4px 20px rgba(0,0,0,0.03)",
        glass: "0 4px 30px rgba(0, 0, 0, 0.05)",
      },
      borderRadius: {
        card: "1rem",
      },
    },
  },
  plugins: [],
};
