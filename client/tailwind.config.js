/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', '"Roboto"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Inter"', '"Roboto"', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      colors: {
        gov: {
          navy: '#123B63',
          blue: '#1D5D91',
          white: '#FFFFFF',
          bg: '#F5F7FA',
          grey: '#E8EDF2',
          text: '#263445',
          muted: '#64748B',
          success: '#198754',
          warning: '#E6A23C',
          danger: '#C62828',
        }
      }
    },
  },
  plugins: [],
}
