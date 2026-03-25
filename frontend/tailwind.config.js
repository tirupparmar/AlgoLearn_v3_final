/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy:   { DEFAULT: '#0C447C', light: '#185FA5', dark: '#042C53' },
        teal:   { DEFAULT: '#1D9E75', light: '#E1F5EE', dark: '#085041' },
        amber:  { DEFAULT: '#BA7517', light: '#FAEEDA', dark: '#412402' },
        coral:  { DEFAULT: '#D85A30', light: '#FAECE7', dark: '#4A1B0C' },
        profit: '#16a34a',
        loss:   '#dc2626',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}
