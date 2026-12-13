/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { ink: '#0b0f1e', panel: '#141a30', panel2: '#1c2442', gold: '#fbbf24' },
    },
  },
  plugins: [],
}
