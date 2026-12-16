import React from 'react';
import type { ResultStatus } from '../types';

interface StatusBadgeProps {
  status: ResultStatus;
  compact?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, compact = false }) => {
  const styleMap: Record<ResultStatus, React.CSSProperties> = {
    PASS: {
      color: 'var(--status-pass)',
      backgroundColor: 'var(--status-pass-bg)',
      borderColor: 'var(--status-pass-border)',
    },
    FAIL: {
      color: 'var(--status-fail)',
      backgroundColor: 'var(--status-fail-bg)',
      borderColor: 'var(--status-fail-border)',
    },
    ABSENT: {
      color: 'var(--status-absent)',
      backgroundColor: 'var(--status-absent-bg)',
      borderColor: 'var(--status-absent-border)',
    },
    'NOT GIVEN': {
      color: 'var(--status-notgiven)',
      backgroundColor: 'var(--status-notgiven-bg)',
      borderColor: 'var(--status-notgiven-border)',
    },
    PENDING: {
      color: 'var(--text-muted)',
      backgroundColor: 'var(--bg-elevated)',
      borderColor: 'var(--border-subtle)',
    },
  };

  const label = status === 'PENDING' ? 'PENDING' : status;

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border font-bold tracking-wide whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      }`}
      style={styleMap[status]}
    >
      {label}
    </span>
  );
};
