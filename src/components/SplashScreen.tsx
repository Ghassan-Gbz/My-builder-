import React from 'react';
import { DEFAULT_SCHOOL_LOCATION, DEFAULT_SCHOOL_NAME } from '../constants/defaults';
import { BrandMark } from './BrandMark';

interface SplashScreenProps {
  fading: boolean;
  onSkip: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ fading, onSkip }) => {
  return (
    <div
      role="status"
      aria-label="Loading TestPro"
      onClick={onSkip}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 transition-opacity duration-200 select-none cursor-pointer ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background: 'radial-gradient(circle at 50% 35%, var(--hero-grad-from) 0%, var(--bg-canvas) 72%)',
      }}
    >
      <div className="flex flex-col items-center text-center max-w-xs">
        <div className="mb-5 drop-shadow-lg">
          <BrandMark size={76} />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
          TestPro
        </h1>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] mt-1.5" style={{ color: 'var(--accent-gold)' }}>
          Test &amp; Marks Report
        </p>

        <div
          className="w-40 h-1 rounded-full overflow-hidden mt-7"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <div
            className="h-full w-full rounded-full animate-splash-bar"
            style={{ backgroundColor: 'var(--accent)' }}
          />
        </div>

        <p className="text-[11px] font-medium tracking-wider uppercase mt-6" style={{ color: 'var(--text-muted)' }}>
          {DEFAULT_SCHOOL_NAME} &middot; {DEFAULT_SCHOOL_LOCATION}
        </p>
      </div>
    </div>
  );
};
