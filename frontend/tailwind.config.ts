import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';

const config: Config = {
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
        lime: { DEFAULT: '#C6E02B', hover: '#B3CC1F', tint: '#F1F8C9' },
        navy: { DEFAULT: '#0F1B3D', 900: '#0A1230', 700: '#1B2B5E' },
        warm: '#FFFDF8',
        ivory: '#F6F2E8',
        charcoal: '#25262B',
        muted: { DEFAULT: '#7A7D85', border: '#E4E0D4' },
      },
      borderColor: { DEFAULT: '#E4E0D4' },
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
