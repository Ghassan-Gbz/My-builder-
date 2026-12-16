import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ToastVariant } from '../types';

export const ToastBar: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  const getIcon = (variant: ToastVariant) => {
    switch (variant) {
      case 'success':
        return <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--status-pass)' }} />;
      case 'error':
        return <AlertCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--status-fail)' }} />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--status-absent)' }} />;
      default:
        return <Info className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />;
    }
  };

  return (
    <div
      className="fixed top-4 right-4 left-4 md:left-auto md:w-96 z-50 flex flex-col gap-2 pointer-events-none pt-safe"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-2.5 px-3.5 py-3 rounded-xl border shadow-xl animate-modal"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="mt-0.5">{getIcon(toast.variant)}</div>
          <p className="text-xs sm:text-sm font-medium flex-1 leading-snug">{toast.message}</p>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="p-0.5 rounded opacity-70 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
