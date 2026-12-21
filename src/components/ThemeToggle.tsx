import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
  variant?: 'default' | 'glass';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  compact = false,
  variant = 'default',
}) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const classes =
    variant === 'glass'
      ? 'min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1.5 rounded-full border border-white/20 bg-black/35 px-2.5 text-xs font-semibold text-[#F5EFE4] backdrop-blur-md hover:bg-black/50 transition active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70'
      : 'min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] transition active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D6B35] dark:focus-visible:ring-[#74A86B]';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      className={classes}
    >
      {isDark ? (
        <Sun className={`w-4 h-4 ${variant === 'glass' ? 'text-[#E7C28D]' : 'text-[#D8A468]'}`} />
      ) : (
        <Moon className={`w-4 h-4 ${variant === 'glass' ? 'text-[#F5EFE4]' : 'text-[#3D6B35]'}`} />
      )}
      {!compact && <span className="hidden sm:inline">{isDark ? 'Claro' : 'Oscuro'}</span>}
    </button>
  );
};
