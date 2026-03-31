/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#F8F7F4',
        surface: '#FFFFFF',
        border: '#E8E6E0',
        'text-primary': '#1A1A18',
        'text-secondary': '#6B6A64',
        'text-muted': '#A8A7A1',
        'accent-black': '#0F0F0E',
        status: {
          pending: '#A8A7A1',
          running: '#2563EB',
          done: '#16A34A',
          failed: '#DC2626',
          waiting: '#D97706',
          cancelled: '#6B7280',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['Geist Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        sm: '6px',
        DEFAULT: '6px',
        md: '10px',
        lg: '14px',
      },
      fontSize: {
        'label': ['12px', { fontWeight: '500', letterSpacing: '0.06em', lineHeight: '1.4' }],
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
