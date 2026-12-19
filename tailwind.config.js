/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--bg) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        elevated: 'rgb(var(--elevated) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        accent: 'rgb(var(--accent) / <alpha-value>)',
        'accent-ink': 'rgb(var(--accent-ink) / <alpha-value>)',
        'accent-soft': 'rgb(var(--accent-soft) / <alpha-value>)',
        accent2: 'rgb(var(--accent2) / <alpha-value>)',
        danger: 'rgb(var(--danger) / <alpha-value>)',
        // Couleurs du texte des cartes (par défaut : palette ; modifiables dans Paramètres)
        term: 'rgb(var(--c-term) / <alpha-value>)',
        definition: 'rgb(var(--c-definition) / <alpha-value>)',
        example: 'rgb(var(--c-example) / <alpha-value>)',
        highlight: 'rgb(var(--c-highlight) / <alpha-value>)',
        meta: 'rgb(var(--c-meta) / <alpha-value>)',
        success: 'rgb(var(--success) / <alpha-value>)',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          '"SF Pro Text"',
          '"SF Pro Display"',
          '"Inter Variable"',
          'system-ui',
          'sans-serif',
        ],
        serif: ['"Fraunces Variable"', 'Georgia', 'serif'],
      },
      borderRadius: { '2xl': '1.25rem', '3xl': '1.75rem' },
      boxShadow: {
        soft: '0 1px 2px rgb(0 0 0 / 0.04), 0 8px 24px -8px rgb(0 0 0 / 0.10)',
        float: '0 2px 6px rgb(0 0 0 / 0.05), 0 24px 48px -16px rgb(0 0 0 / 0.18)',
      },
    },
  },
  plugins: [],
};
