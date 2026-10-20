/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Pure monochrome mapping (Black, White & Grayscale)
        emerald: {
          50:  '#ffffff',
          100: '#18181b',
          200: '#27272a',
          300: '#3f3f46',
          400: '#52525b',
          500: '#71717a',
          600: '#3f3f46',
          700: '#27272a',
          800: '#18181b',
          900: '#09090b',
          950: '#000000',
        },
        saffron: {
          DEFAULT: '#000000',
          50: '#f4f4f5',
          100: '#e4e4e7',
          200: '#d4d4d8',
          300: '#a1a1aa',
          400: '#71717a',
          500: '#000000',
          600: '#18181b',
          700: '#27272a',
        },
        chrome: {
          yellow: '#000000',
          gold: '#18181b',
        },
        crimson: {
          DEFAULT: '#000000',
          50: '#f4f4f5',
          100: '#e4e4e7',
          200: '#d4d4d8',
          300: '#71717a',
          400: '#52525b',
          500: '#000000',
          600: '#18181b',
          700: '#27272a',
          800: '#18181b',
        },
        brand: {
          50:  '#f4f4f5',
          100: '#e4e4e7',
          200: '#d4d4d8',
          300: '#a1a1aa',
          400: '#71717a',
          500: '#000000',
          600: '#18181b',
          700: '#27272a',
          800: '#18181b',
          900: '#000000',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
    },
  },
  plugins: [],
}
