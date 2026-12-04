/** @type {import('tailwindcss').Config} */

// Every colour is a CSS variable (RGB channels) defined in src/index.css for light and dark mode,
// so `bg-ink/5`-style opacity modifiers keep working and one class covers both themes.
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;
const tone = (name) => ({ DEFAULT: v(name), tint: v(`${name}-tint`), ink: v(`${name}-ink`) });

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // "Calm Workspace" palette. Token names are semantic, not literal:
        // `cobalt` is the primary accent (deep green), `marker` marks AI suggestions (violet).
        paper: v('paper'),
        sheet: v('sheet'),
        ink: { DEFAULT: v('ink'), soft: v('ink-soft'), faint: v('ink-faint') },
        rule: v('rule'),
        cobalt: { DEFAULT: v('cobalt'), dark: v('cobalt-dark'), tint: v('cobalt-tint') },
        'on-cobalt': v('on-cobalt'),
        marker: tone('marker'),
        bug: tone('bug'),
        ok: tone('ok'),
        warn: tone('warn'),
        info: tone('info'),
        review: tone('review'),
        neutral: tone('neutral'),
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px rgb(0 0 0 / 0.06), 0 6px 16px -10px rgb(0 0 0 / 0.15)',
        lift: '0 16px 32px -12px rgb(0 0 0 / 0.30)',
      },
    },
  },
  plugins: [],
};
