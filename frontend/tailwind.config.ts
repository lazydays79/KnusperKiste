import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

// All colours are exposed via CSS custom properties declared in src/styles/theme.css
// so that the dark theme switches via a single `dark` class on <html>.
// web-frontend.md §Token-Architektur.
const cssVar = (name: string) => `var(--${name})`;

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: cssVar('color-brand-50'),
          100: cssVar('color-brand-100'),
          200: cssVar('color-brand-200'),
          300: cssVar('color-brand-300'),
          400: cssVar('color-brand-400'),
          500: cssVar('color-brand-500'),
          600: cssVar('color-brand-600'),
          700: cssVar('color-brand-700'),
          800: cssVar('color-brand-800'),
          900: cssVar('color-brand-900'),
          DEFAULT: cssVar('color-brand-default'),
        },
        herb: {
          DEFAULT: cssVar('color-herb-default'),
        },
        surface: {
          base: cssVar('color-surface-base'),
          raised: cssVar('color-surface-raised'),
          sunken: cssVar('color-surface-sunken'),
        },
        border: {
          subtle: cssVar('color-border-subtle'),
          strong: cssVar('color-border-strong'),
        },
        text: {
          primary: cssVar('color-text-primary'),
          secondary: cssVar('color-text-secondary'),
          muted: cssVar('color-text-muted'),
        },
        status: {
          success: cssVar('color-status-success'),
          warning: cssVar('color-status-warning'),
          danger: cssVar('color-status-danger'),
          info: cssVar('color-status-info'),
        },
        program: {
          'airfry-bg': cssVar('color-program-airfry-bg'),
          'airfry-fg': cssVar('color-program-airfry-fg'),
          'roast-bg': cssVar('color-program-roast-bg'),
          'roast-fg': cssVar('color-program-roast-fg'),
          'bake-bg': cssVar('color-program-bake-bg'),
          'bake-fg': cssVar('color-program-bake-fg'),
          'grill-bg': cssVar('color-program-grill-bg'),
          'grill-fg': cssVar('color-program-grill-fg'),
          'reheat-bg': cssVar('color-program-reheat-bg'),
          'reheat-fg': cssVar('color-program-reheat-fg'),
          'dry-bg': cssVar('color-program-dry-bg'),
          'dry-fg': cssVar('color-program-dry-fg'),
          'proof-bg': cssVar('color-program-proof-bg'),
          'proof-fg': cssVar('color-program-proof-fg'),
        },
      },
      borderRadius: {
        sm: '6px',
        md: '10px',
        lg: '14px',
        full: '9999px',
      },
      boxShadow: {
        sm: '0 1px 2px rgba(60,40,20,0.06)',
        md: '0 4px 12px rgba(60,40,20,0.08)',
        lg: '0 12px 32px rgba(60,40,20,0.12)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      fontSize: {
        caption: ['12px', { lineHeight: '1.4' }],
        small: ['13px', { lineHeight: '1.5' }],
        body: ['14px', { lineHeight: '1.55' }],
        lead: ['16px', { lineHeight: '1.5' }],
        h3: ['18px', { lineHeight: '1.3' }],
        h2: ['22px', { lineHeight: '1.25' }],
        h1: ['28px', { lineHeight: '1.2' }],
      },
      spacing: {
        section: '32px',
        stack: '16px',
      },
      maxWidth: {
        container: '1100px',
      },
      backgroundColor: {
        backdrop: 'rgba(60,40,20,0.5)',
      },
      transitionDuration: {
        fast: '150ms',
        modal: '200ms',
        toast: '180ms',
      },
    },
  },
  plugins: [
    plugin(({ addVariant }) => {
      addVariant('pointer-coarse', '@media (pointer: coarse)');
      addVariant('hover-hover', '@media (hover: hover)');
    }),
  ],
};

export default config;
