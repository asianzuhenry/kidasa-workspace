import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: '1.25rem', md: '2rem', lg: '3rem' },
      screens: { sm: '640px', md: '768px', lg: '1024px', xl: '1280px', '2xl': '1440px' },
    },
    borderRadius: {
      none: '0',
      sm: '1px',
      DEFAULT: '2px',
      md: '2px',
      lg: '3px',
      full: '9999px',
    },
    extend: {
      colors: {
        // Theme-aware tokens (values live in src/styles/index.css as CSS variables)
        lime: { DEFAULT: '#C6E02B', hover: '#B3CC1F', tint: 'rgb(var(--c-lime-tint) / <alpha-value>)' },
        navy: { DEFAULT: 'rgb(var(--c-navy) / <alpha-value>)', 900: '#0A1230', 700: 'rgb(var(--c-navy-700) / <alpha-value>)' },
        warm: 'rgb(var(--c-warm) / <alpha-value>)',
        ivory: 'rgb(var(--c-ivory) / <alpha-value>)',
        charcoal: 'rgb(var(--c-charcoal) / <alpha-value>)',
        white: 'rgb(var(--c-white) / <alpha-value>)',
        muted: { DEFAULT: 'rgb(var(--c-muted) / <alpha-value>)', border: 'rgb(var(--c-border) / <alpha-value>)' },
        // Fixed dark navy for text placed on lime (never flips with the theme)
        ink: '#0F1B3D',
      },
      borderColor: { DEFAULT: 'rgb(var(--c-border) / <alpha-value>)' },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'Cambria', 'serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      letterSpacing: { eyebrow: '0.2em' },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(12px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        'slide-in-right': { '0%': { transform: 'translateX(100%)' }, '100%': { transform: 'translateX(0)' } },
      },
      animation: {
        'fade-up': 'fade-up 300ms ease-out both',
        'fade-in': 'fade-in 250ms ease-out both',
        'slide-in-right': 'slide-in-right 250ms ease-out both',
      },
    },
  },
  plugins: [forms],
};

export default config;
