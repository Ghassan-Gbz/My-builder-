import React, { useEffect, useRef } from 'react';
import { Copy, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ManualCopyModal: React.FC = () => {
  const { manualCopy, closeManualCopy, notify } = useApp();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (manualCopy && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [manualCopy]);

  if (!manualCopy) return null;

  const handleSelectAll = () => {
    if (textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
      textareaRef.current.setSelectionRange(0, manualCopy.content.length);
      notify('Text selected. Tap Copy on your device toolbar.', 'info');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={manualCopy.title}
    >
      <div className="tp-card w-full max-w-lg p-5 shadow-2xl animate-modal flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
            {manualCopy.title}
          </h3>
          <button
            type="button"
            onClick={closeManualCopy}
            className="p-2 rounded-lg hover:bg-[var(--bg-hover)]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
          Automatic clipboard access is restricted in this browser/WebView. Tap &ldquo;Select All&rdquo; below and copy the text manually.
        </p>
        <textarea
          ref={textareaRef}
          readOnly
          value={manualCopy.content}
          className="tp-input font-mono-report text-xs flex-1 min-h-[240px] resize-none leading-relaxed"
        />
        <div className="flex items-center justify-end gap-2 mt-4">
          <button type="button" onClick={handleSelectAll} className="tp-btn tp-btn-primary">
            <Copy className="w-4 h-4" />
            Select All
          </button>
          <button type="button" onClick={closeManualCopy} className="tp-btn tp-btn-secondary">
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
