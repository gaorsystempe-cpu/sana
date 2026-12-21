import React from 'react';
import { useTheme } from '../context/ThemeContext';

interface SanaLogoProps {
  className?: string;
  showWordmark?: boolean;
  tone?: 'auto' | 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
}

export const SanaLogo: React.FC<SanaLogoProps> = ({
  className = '',
  showWordmark = true,
  tone = 'auto',
  size = 'md',
}) => {
  const { theme } = useTheme();
  const resolvedLightText = tone === 'light' || (tone === 'auto' && theme === 'dark');

  const iconSizes = {
    sm: 'h-7 w-7',
    md: 'h-9 w-9',
    lg: 'h-11 w-11',
  };

  const textSizes = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-3xl',
  };

  const fg = resolvedLightText ? '#F5EFE4' : '#161916';
  const strokeFg = resolvedLightText ? '#EFE6D5' : '#161916';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}>
      <svg
        viewBox="0 0 64 76"
        fill="none"
        className={`${iconSizes[size]} shrink-0`}
        aria-hidden="true"
      >
        <rect
          x="6"
          y="4"
          width="52"
          height="68"
          rx="24"
          stroke={strokeFg}
          strokeWidth="3.2"
        />
        <path
          d="M44 19C44 12.5 38 9 30.5 9C22.5 9 17 13.8 17 20.5C17 28.5 24.5 32 33 35.8C41.5 39.6 47.5 43.2 47.5 52C47.5 60.2 40.5 66.5 31 66.5C22.5 66.5 16.5 61.8 16 54.5"
          stroke={strokeFg}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M45.5 23.5C43 17 37.5 14 31 14C24.5 14 20.5 17.5 20.5 22.2C20.5 27.5 26 30.2 33.5 33.6C40.8 36.8 44.8 41.2 44.8 48.2C44.8 55.2 39 61 31.2 61C24.5 61 19.8 57.5 18.2 52"
          stroke={strokeFg}
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.7"
        />
      </svg>
      {showWordmark && (
        <span
          className={`font-display ${textSizes[size]} font-bold tracking-tight leading-none`}
          style={{ color: fg }}
        >
          sana
        </span>
      )}
    </span>
  );
};
