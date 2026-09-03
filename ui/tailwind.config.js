/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        app: {
          bg: 'var(--app-bg)',
          elevated: 'var(--app-bg-elevated)',
          surface: 'var(--app-surface)',
          surface2: 'var(--app-surface-2)',
          border: 'var(--app-border)',
        },
        ink: {
          DEFAULT: 'var(--app-text)',
          dim: 'var(--app-text-dim)',
          faint: 'var(--app-text-faint)',
        },
        accent: 'var(--app-accent)',
        period: 'var(--app-period)',
        ovulation: 'var(--app-ovulation)',
        intimacy: 'var(--app-intimacy)',
        wellness: 'var(--app-wellness)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};