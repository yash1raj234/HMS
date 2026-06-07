import type { Config } from 'tailwindcss';
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#10241f',        // deep clinical green-slate
        primary: '#0d9488',    // teal
        'primary-dark': '#0f766e',
        paper: '#f7f9f8',
        line: '#e3e9e7',
      },
      fontFamily: {
        sans: ['var(--font-plex)', 'system-ui', 'sans-serif'],
        display: ['var(--font-fraunces)', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
