import React, { useEffect, useState } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ConfirmModal: React.FC = () => {
  const { confirmDialog, closeConfirm } = useApp();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setChecked(false);
  }, [confirmDialog]);

  useEffect(() => {
    if (!confirmDialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeConfirm(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmDialog, closeConfirm]);

  if (!confirmDialog) return null;

  const {
    title,
    message,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    destructive = false,
    requireCheckboxLabel,
  } = confirmDialog;

  const canProceed = !requireCheckboxLabel || checked;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tp-confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeConfirm(false);
      }}
    >
      <div className="tp-card w-full max-w-md p-5 shadow-2xl animate-modal" style={{ backgroundColor: 'var(--bg-surface)' }}>
        <div className="flex items-start gap-3.5">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: destructive ? 'var(--status-fail-bg)' : 'var(--accent-soft)',
              color: destructive ? 'var(--status-fail)' : 'var(--accent-text)',
            }}
          >
            {destructive ? <AlertTriangle className="w-5 h-5" /> : <HelpCircle className="w-5 h-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <h3 id="tp-confirm-title" className="text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
              {title}
            </h3>
            <p className="text-sm mt-1.5 leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>
              {message}
            </p>
          </div>
        </div>

        {requireCheckboxLabel && (
          <label
            className="mt-4 flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer select-none"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-rose-500 shrink-0"
            />
            <span className="text-xs font-medium leading-snug" style={{ color: 'var(--text-primary)' }}>
              {requireCheckboxLabel}
            </span>
          </label>
        )}

        <div className="flex items-center justify-end gap-2.5 mt-5">
          <button
            type="button"
            onClick={() => closeConfirm(false)}
            className="tp-btn tp-btn-secondary"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={!canProceed}
            onClick={() => closeConfirm(true)}
            className={`tp-btn ${destructive ? 'tp-btn-danger' : 'tp-btn-primary'}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
