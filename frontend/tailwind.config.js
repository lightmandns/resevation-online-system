/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FAF7F0',
          100: '#F8F5EE',
          200: '#EFE9DC',
          300: '#E1D7C2',
          400: '#CBBBA0',
        },
        sage: {
          50: '#F4F7F4',
          100: '#E6EEE6',
          200: '#CBDCCB',
          300: '#A4BEA5',
          400: '#7C967E',
          500: '#5F7A61',
          600: '#4A634D',
          700: '#3D5440',
          800: '#344937',
          900: '#263729',
        },
        gold: {
          50: '#FDF9EE',
          100: '#F8EED3',
          200: '#EED9A1',
          300: '#DFC06B',
          400: '#D4AF37',
          500: '#C8A24B',
          600: '#A88332',
          700: '#826320',
        },
      },
      fontFamily: {
        serif: ['"DM Serif Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 30px -6px rgba(74, 99, 77, 0.10)',
        card: '0 14px 36px -10px rgba(74, 99, 77, 0.16)',
        gold: '0 10px 28px -6px rgba(200, 162, 75, 0.36)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
    },
  },
  plugins: [],
};
