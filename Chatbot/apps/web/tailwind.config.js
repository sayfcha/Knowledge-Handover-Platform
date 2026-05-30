/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        // SIX orange accent
        brand: {
          50: '#fff4ef',
          100: '#ffe5d8',
          300: '#f6a283',
          400: '#f2733f',
          500: '#e0512d',
          600: '#c23c18',
          700: '#9a2f12',
        },
        // Quiet neutral graphite (iOS-dark feel)
        ink: {
          700: '#2a313c',
          800: '#1b212b',
          900: '#141922',
          950: '#0d1014',
        },
      },
      boxShadow: {
        // Subtle, flat elevation — no neon
        glow: '0 1px 2px rgba(0,0,0,0.3)',
        'glow-amber': '0 1px 2px rgba(0,0,0,0.3)',
        'glow-emerald': '0 1px 2px rgba(0,0,0,0.3)',
        'glow-sky': '0 1px 2px rgba(0,0,0,0.3)',
        card: '0 1px 2px rgba(0,0,0,0.2), 0 8px 24px -18px rgba(0,0,0,0.6)',
        'card-lg': '0 1px 2px rgba(0,0,0,0.25), 0 20px 50px -30px rgba(0,0,0,0.7)',
      },
      keyframes: {
        'pulse-ring': {
          '0%': { boxShadow: '0 0 0 0 rgba(224,81,45,0.45)' },
          '70%': { boxShadow: '0 0 0 10px rgba(224,81,45,0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(224,81,45,0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-5px)' },
        },
        'pop-in': {
          '0%': { transform: 'scale(0.6)', opacity: '0' },
          '60%': { transform: 'scale(1.08)', opacity: '1' },
          '100%': { transform: 'scale(1)' },
        },
        'gradient-pan': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        sheen: {
          '0%': { transform: 'translateX(-120%)' },
          '60%, 100%': { transform: 'translateX(220%)' },
        },
      },
      animation: {
        'pulse-ring': 'pulse-ring 1.8s ease-out infinite',
        shimmer: 'shimmer 2.2s linear infinite',
        float: 'float 5s ease-in-out infinite',
        'pop-in': 'pop-in 0.5s cubic-bezier(0.34,1.56,0.64,1) both',
        'gradient-pan': 'gradient-pan 6s ease infinite',
        sheen: 'sheen 2.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
