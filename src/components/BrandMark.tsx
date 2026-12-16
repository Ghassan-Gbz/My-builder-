import React from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Custom geometric Falcon & Shield emblem for TestPro (used strictly in-app, never in exported student reports).
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 38, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="var(--bg-elevated)" />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="14.5"
        stroke="var(--accent-gold)"
        strokeOpacity="0.55"
        strokeWidth="2"
      />
      {/* Stylized soaring falcon wing crest */}
      <path
        d="M14 23C22 15.5 42 15.5 50 23C43.5 23.8 37.5 25.5 32 30.2C26.5 25.5 20.5 23.8 14 23Z"
        fill="var(--accent-gold)"
      />
      {/* Academic pillar / checkmark shield */}
      <path
        d="M21 31H43V36.5H35V49H29V36.5H21V31Z"
        fill="var(--accent)"
      />
      <circle cx="32" cy="14.5" r="2.2" fill="var(--accent-gold)" />
    </svg>
  );
};
