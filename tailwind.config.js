/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--color-canvas)',
        bg: 'var(--color-bg)',
        surface: 'var(--color-surface)',
        'surface-muted': 'var(--color-surface-muted)',
        border: 'var(--color-border)',
        'border-strong': 'var(--color-border-strong)',
        'text-primary': 'var(--color-text-primary)',
        'text-secondary': 'var(--color-text-secondary)',
        'text-muted': 'var(--color-text-muted)',
        accent: {
          DEFAULT: 'rgb(var(--color-accent-rgb) / <alpha-value>)',
          light: 'var(--color-accent-light)',
          dark: 'var(--color-accent-dark)',
          contrast: 'var(--color-accent-contrast)',
        },
        'accent-black': '#0F0F0E',
        status: {
          pending: 'var(--color-status-pending)',
          running: 'var(--color-status-running)',
          done: 'var(--color-status-done)',
          failed: 'var(--color-status-failed)',
          waiting: 'var(--color-status-waiting)',
          cancelled: 'var(--color-status-cancelled)',
        },
        good: { bg: 'var(--color-good-bg)', fg: 'var(--color-good-fg)' },
        warning: {
          bg: 'var(--color-warning-bg)',
          fg: 'var(--color-warning-fg)',
          border: 'var(--color-warning-border)',
        },
        bad: { bg: 'var(--color-bad-bg)', fg: 'var(--color-bad-fg)' },
        quiet: { bg: 'var(--color-quiet-bg)', fg: 'var(--color-quiet-fg)' },
        running: { bg: 'var(--color-running-bg)', fg: 'var(--color-running-fg)' },
        danger: {
          bg: 'var(--color-danger-bg)',
          fg: 'var(--color-danger-fg)',
          border: 'var(--color-danger-border)',
        },
        scrim: 'var(--color-scrim)',
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
        display: ['Space Grotesk', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        sm: '6px',
        DEFAULT: '6px',
        md: '10px',
        lg: '14px',
      },
      // The console's type scale. It keeps Tailwind's own names, because `cn` (tailwind-merge)
      // takes a made-up one such as `text-body` for a colour and drops it.
      fontSize: {
        xs: ['12px', '18px'], // labels, counters, notes; nothing is smaller
        sm: ['13px', '18px'], // helper text
        base: ['14px', '20px'], // body text, names of rows and cards
        lg: ['16px', '24px'], // section headings
        xl: ['22px', '28px'], // page titles, the total inside a chart
        '3xl': ['32px', '40px'], // the number on a stat card
      },
      keyframes: {
        pulse_dot: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.3' },
        },
      },
      animation: {
        'pulse-dot': 'pulse_dot 1.5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
