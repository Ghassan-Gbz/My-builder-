import React, { useMemo } from 'react';
import { CheckCircle2, Info, ShieldCheck, WifiOff } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import {
  APP_NAME,
  APP_VERSION,
  DEVELOPER_CREDIT,
} from '../constants/defaults';
import { useApp } from '../context/AppContext';
import { getDeviceCapabilities } from '../utils/sharing';

export const AboutScreen: React.FC = () => {
  const { settings, storageMode } = useApp();
  const caps = useMemo(() => getDeviceCapabilities(), []);

  const diagnostics = [
    { label: 'Active Local Storage', value: storageMode === 'indexeddb' ? 'IndexedDB' : 'localStorage Fallback', ok: true },
    { label: 'Offline PDF Engine', value: 'Bundled Locally (jsPDF)', ok: true },
    { label: 'HTML5 Canvas (PNG Reports)', value: caps.hasCanvas ? 'Supported' : 'Unavailable', ok: caps.hasCanvas },
    { label: 'Clipboard API', value: caps.hasClipboardApi ? 'Supported (+ fallback)' : 'Legacy/Manual Fallback', ok: true },
    { label: 'Native Text Share API', value: caps.hasWebShare ? 'Supported' : 'Use Copy / Download', ok: caps.hasWebShare },
    { label: 'Native File Share API', value: caps.hasFileShare ? 'Supported' : 'Use Download Fallback', ok: caps.hasFileShare },
  ];

  return (
    <div className="space-y-4 animate-screen max-w-3xl">
      <section className="tp-hero-card p-6 text-center">
        <div className="flex justify-center mb-4">
          <BrandMark size={68} />
        </div>
        <h2 className="text-xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
          {APP_NAME}
        </h2>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] mt-1.5" style={{ color: 'var(--accent-gold)' }}>
          {settings.schoolName} &middot; {settings.schoolLocation}
        </p>
        <p className="text-xs mt-2 tabular-nums" style={{ color: 'var(--text-muted)' }}>
          Version {APP_VERSION} &middot; Standalone Offline Edition
        </p>

        <div
          className="mt-5 inline-flex flex-col items-center px-5 py-3 rounded-xl border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
        >
          <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            {DEVELOPER_CREDIT}
          </span>
          <span className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Developer credit is never included in exported or shared student reports.
          </span>
        </div>
      </section>

      {/* Calculation Rules */}
      <section className="tp-card p-4 sm:p-5 space-y-2.5">
        <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <ShieldCheck className="w-4 h-4" style={{ color: 'var(--status-pass)' }} />
          Calculation &amp; Report Standards
        </h3>
        <ul className="text-xs sm:text-sm space-y-2 leading-relaxed list-disc pl-5" style={{ color: 'var(--text-secondary)' }}>
          <li>
            <strong style={{ color: 'var(--text-primary)' }}>PASS / FAIL Rule:</strong> Calculated strictly against each test&rsquo;s configured Passing Marks, independent of letter grade labels.
          </li>
          <li>
            <strong style={{ color: 'var(--text-primary)' }}>Status Isolation:</strong> <code>ABSENT</code> and <code>NOT GIVEN</code> students retain their own status and are excluded from class averages, highest/lowest marks, and failure counts.
          </li>
          <li>
            <strong style={{ color: 'var(--text-primary)' }}>Dense Ranking:</strong> Only passing students receive positions. Tied scores share the same position (e.g., 95 &rarr; 1st, 95 &rarr; 1st, 88 &rarr; 2nd, 80 &rarr; 3rd).
          </li>
          <li>
            <strong style={{ color: 'var(--text-primary)' }}>Report Consistency:</strong> Simple Text, PDF, standalone HTML, and PNG image reports all share one centralized calculation engine and sort order (PASS &rarr; FAIL &rarr; ABSENT &rarr; NOT GIVEN).
          </li>
        </ul>
      </section>

      {/* Offline & Device Capability Check */}
      <section className="tp-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <WifiOff className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            Device &amp; WebView Capabilities
          </h3>
          <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
            No internet required
          </span>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {diagnostics.map((d) => (
            <div key={d.label} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs sm:text-sm">
              <span style={{ color: 'var(--text-secondary)' }}>{d.label}</span>
              <span
                className="inline-flex items-center gap-1.5 font-semibold"
                style={{ color: d.ok ? 'var(--status-pass)' : 'var(--text-muted)' }}
              >
                {d.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Info className="w-3.5 h-3.5" />}
                {d.value}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
