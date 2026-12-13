import React from 'react';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  iconOnly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Original SAARTHI logo mark.
 * Combines a minimal geometric compass/chariot-prow vector with an upward
 * guiding arc — communicating direction, trust, and career progression.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'light',
  iconOnly = false,
  size = 'md',
  className = '',
}) => {
  const iconDimensions =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
  const wordmarkColor = variant === 'dark' ? 'text-white' : 'text-[#101820]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}>
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDimensions} shrink-0`}
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="8" fill="#0788F9" />
        {/* Guiding horizon / path arc */}
        <path
          d="M8.5 25.5C12.5 21.8 23.5 21.8 27.5 25.5"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />
        {/* Upward compass / charioteer arrow */}
        <path
          d="M18 7.5L26 23.5L18 19.6L10 23.5L18 7.5Z"
          fill="#FFFFFF"
        />
        {/* Center guiding node */}
        <circle cx="18" cy="15.2" r="2.1" fill="#0788F9" />
      </svg>
      {!iconOnly && (
        <span
          className={`font-[family-name:var(--font-display)] font-bold tracking-tight ${textSize} ${wordmarkColor}`}
        >
          SAARTHI
        </span>
      )}
    </span>
  );
};
