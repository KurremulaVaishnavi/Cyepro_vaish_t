/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        hyundai: {
          navy: "#1F3A3D",
          "navy-dark": "#162A2C",
          "navy-light": "#2C5256",
          blue: "#3B7A6B",
          sky: "#E8F0ED",
          silver: "#E2DFD7",
          slate: "#F3F1EC",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 2px 10px rgba(31, 58, 61, 0.05), 0 1px 3px rgba(31, 58, 61, 0.03)",
      },
    },
  },
  plugins: [],
};
