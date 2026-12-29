/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        ink: {
          DEFAULT: '#111110',
          muted: '#57534E',
          subtle: '#78716C',
        },
        canvas: {
          DEFAULT: '#FAF8F5',
          elevated: '#FFFFFF',
          warm: '#F3EFEA',
          dark: '#161513',
        },
        brand: {
          DEFAULT: '#9A6B32',
          hover: '#7D5524',
          light: '#F6EFE6',
        },
        line: {
          DEFAULT: '#E7E2DA',
          strong: '#D6CFC4',
        },
      },
    },
  },
  plugins: [],
};
