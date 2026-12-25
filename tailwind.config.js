/**  @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
               forest: {
          50: '#e8f5e8',
          100: '#c8e6c8',
          200: '#9dd49d',
          300: '#6bb86b',
          400: '#4a9a4a',
          500: '#2e7d2e',
          600: '#1f5f1f',
          700: '#194519',
          800: '#123412',
          900: '#0a240a'
        },
        earth: {
          50: '#f4f2f0',
          100: '#e5dfd8',
          200: '#d2c5b5',
          300: '#b8a489',
          400: '#9c8262',
          500: '#7a5f42',
          600: '#5d4632',
          700: '#4a3527',
          800: '#3a291e',
          900: '#2d1f16'
        }
 ,
        beige: {
          50: '#fdfcfb',
          100: '#f8f5f0',
          200: '#f2ebe0',
          300: '#e9dcc7',
          400: '#dcc9a6',
          500: '#c9b388',
          600: '#b69b6b',
          700: '#9c8454',
          800: '#806c46',
          900: '#69593a'
        }
      }
    },
  },
  plugins: [],
};
 