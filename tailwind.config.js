/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#070B14',
        surface: '#0D1422',
        cyan: '#00D9FF',
        violet: '#8B5CF6',
        success: '#34D399',
        warning: '#F59E0B',
        critical: '#EF4444',
        ink: '#EAF2FF',
        secondary: '#9FB0C9',
        muted: '#6B7D99',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
