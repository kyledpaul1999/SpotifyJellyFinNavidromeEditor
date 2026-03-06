/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        spotify: {
          green: '#1DB954',
          dark: '#191414',
          light: '#282828',
          lighter: '#404040',
          white: '#FFFFFF'
        }
      }
    },
  },
  plugins: [],
}
