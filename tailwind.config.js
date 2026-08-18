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
      fontSize: {
        label: ['12px', { fontWeight: '600', letterSpacing: '0.06em', lineHeight: '1.4' }],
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
