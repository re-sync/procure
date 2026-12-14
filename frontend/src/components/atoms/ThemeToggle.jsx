import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';

export default function ThemeToggle({ className = '' }) {
  const { theme, toggle } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
      className={`relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-card hover:shadow-[0_4px_0_0_rgb(var(--line)),0_10px_18px_-8px_rgb(0_0_0/0.3)] active:translate-y-0 active:shadow-none motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4A7C9B] ${className}`}
    >
      {/* Both icons stay mounted and swap with a spin, so the change animates instead of snapping */}
      <Moon
        className={`absolute h-5 w-5 transition-all duration-500 ease-out motion-reduce:transition-none ${
          isDark ? 'rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'
        }`}
      />
      <Sun
        className={`absolute h-5 w-5 transition-all duration-500 ease-out motion-reduce:transition-none ${
          isDark ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-0 opacity-0'
        }`}
      />
    </button>
  );
}
