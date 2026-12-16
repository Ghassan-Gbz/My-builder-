import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileDown,
  FileText,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Printer,
  RefreshCw,
  Share2,
  Table2,
  Trash2,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { SummaryPanel } from '../components/SummaryPanel';
import { useApp } from '../context/AppContext';
import { evaluateStoredEntries } from '../engine/calculations';
import { generateHtmlReport } from '../reports/htmlReport';
import { type GeneratedPngResult, generatePngReport } from '../reports/imageReport';
import { type GeneratedPdfResult, generatePdfReport } from '../reports/pdfReport';
import { generateTextReport } from '../reports/textReport';
import type { ActiveDraft } from '../types';
import {
  buildReportFileName,
  formatCleanNumber,
  formatPercentage,
  formatTeacherName,
  formatVerifiedBy,
  generateId,
} from '../utils/format';
import {
  copyTextToClipboard,
  downloadBlob,
  shareBlobFile,
  sharePlainText,
} from '../utils/sharing';

type ReportTab = 'text' | 'pdf' | 'html' | 'png' | 'table';

export const ReportViewerScreen: React.FC = () => {
  const {
    route,
    reports,
    settings,
    setDraft,
    deleteReport,
    confirm,
    notify,
    openManualCopy,
    navigate,
  } = useApp();

  const report = useMemo(() => {
    if (route.reportId) {
      return reports.find((r) => r.id === route.reportId) ?? null;
    }
    return reports[0] ?? null;
  }, [reports, route.reportId]);

  const [activeTab, setActiveTab] = useState<ReportTab>('text');
  const [textContent, setTextContent] = useState<string>('');
  const [textGeneratedCount, setTextGeneratedCount] = useState(0);
  const [copiedFlag, setCopiedFlag] = useState(false);

  const [htmlContent, setHtmlContent] = useState<string>('');
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [pdfResult, setPdfResult] = useState<GeneratedPdfResult | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [pngResult, setPngResult] = useState<GeneratedPngResult | null>(null);
  const [pngBusy, setPngBusy] = useState(false);
  const [pngError, setPngError] = useState<string | null>(null);

  const reportPrefs = settings.reportPreferences;

  const computed = useMemo(() => {
    if (!report) return null;
    return evaluateStoredEntries({
      entries: report.entries,
      totalMarks: report.totalMarks,
      passingMarks: report.passingMarks,
      gradeRules: report.gradeRulesSnapshot,
    });
  }, [report]);

  // Reset cached exports when report or preferences change
  useEffect(() => {
    if (!report) return;
    setTextContent(generateTextReport(report, reportPrefs));
    setHtmlContent(generateHtmlReport(report, reportPrefs));
    setPdfResult(null);
    setPdfError(null);
    setPngResult(null);
    setPngError(null);
    setCopiedFlag(false);
    setTextGeneratedCount(1);
  }, [report, reportPrefs]);

  const buildPdf = useCallback(async () => {
    if (!report) return null;
    setPdfBusy(true);
    setPdfError(null);
    try {
      const res = await generatePdfReport(report, reportPrefs);
      setPdfResult(res);
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF generation failed.';
      setPdfError(msg);
      notify(msg, 'error');
      return null;
    } finally {
      setPdfBusy(false);
    }
  }, [report, reportPrefs, notify]);

  const buildPng = useCallback(async () => {
    if (!report) return null;
    setPngBusy(true);
    setPngError(null);
    try {
      const res = await generatePngReport(report, reportPrefs);
      setPngResult(res);
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PNG generation failed.';
      setPngError(msg);
      notify(msg, 'error');
      return null;
    } finally {
      setPngBusy(false);
    }
  }, [report, reportPrefs, notify]);

  // Lazily generate PDF / PNG when entering those tabs for instant initial screen load
  useEffect(() => {
    if (!report) return;
    if (activeTab === 'pdf' && !pdfResult && !pdfBusy && !pdfError) {
      void buildPdf();
    }
    if (activeTab === 'png' && !pngResult && !pngBusy && !pngError) {
      void buildPng();
    }
  }, [activeTab, report, pdfResult, pdfBusy, pdfError, pngResult, pngBusy, pngError, buildPdf, buildPng]);

  if (!report || !computed) {
    return (
      <div className="tp-card p-8 text-center animate-screen">
        <FileText className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
          Report Not Found
        </h2>
        <p className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--text-secondary)' }}>
          This report may have been deleted. Browse Report History or create a new test.
        </p>
        <div className="flex justify-center gap-2.5 mt-4">
          <button type="button" onClick={() => navigate('history')} className="tp-btn tp-btn-secondary">
            Report History
          </button>
          <button type="button" onClick={() => navigate('new-test')} className="tp-btn tp-btn-primary">
            New Test
          </button>
        </div>
      </div>
    );
  }

  const totalStr = formatCleanNumber(report.totalMarks, 2);
  const passingStr = formatCleanNumber(report.passingMarks, 2);
  const decimals = reportPrefs.percentageDecimals;

  /* ---------- Text Report Actions ---------- */
  const handleRegenerateText = () => {
    const fresh = generateTextReport(report, reportPrefs);
    setTextContent(fresh);
    setTextGeneratedCount((c) => c + 1);
    notify('Text report regenerated from latest student data.', 'success');
  };

  const handleCopyText = async () => {
    const out = await copyTextToClipboard(textContent);
    if (out.ok) {
      setCopiedFlag(true);
      notify('Text report copied to clipboard.', 'success');
      window.setTimeout(() => setCopiedFlag(false), 2400);
    } else {
      notify(out.error ?? 'Could not copy automatically. Opening manual copy.', 'warning');
      openManualCopy('Copy Text Report', textContent);
    }
  };

  const handleShareText = async () => {
    const title = `Class ${report.classLabel} ${report.subjectName} — Test Result`;
    const out = await sharePlainText(title, textContent);
    if (out.ok) {
      notify('Share sheet completed.', 'success');
    } else if (out.cancelled) {
      notify('Sharing cancelled.', 'info');
    } else {
      notify('Native sharing is unavailable here. Use Copy Report or Download TXT.', 'warning');
    }
  };

  const handleDownloadTxt = async () => {
    const filename = buildReportFileName(report.classLabel, report.subjectName, report.dateLabel, 'txt');
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const out = await downloadBlob(blob, filename);
    if (out.ok) {
      notify(`Download started: ${filename}`, 'success');
    } else {
      notify(out.error ?? 'Could not download TXT file.', 'error');
      openManualCopy('Save Text Report Manually', textContent);
    }
  };

  /* ---------- PDF Report Actions ---------- */
  const handleDownloadPdf = async () => {
    const res = pdfResult ?? (await buildPdf());
    if (!res) return;
    const filename = buildReportFileName(report.classLabel, report.subjectName, report.dateLabel, 'pdf');
    const out = await downloadBlob(res.blob, filename);
    if (out.ok) {
      notify(`PDF download started: ${filename}`, 'success');
    } else {
      notify(out.error ?? 'Could not trigger PDF download.', 'error');
    }
  };

  const handleSharePdf = async () => {
    const res = pdfResult ?? (await buildPdf());
    if (!res) return;
    const filename = buildReportFileName(report.classLabel, report.subjectName, report.dateLabel, 'pdf');
    const out = await shareBlobFile(
      res.blob,
      filename,
      `Class ${report.classLabel} ${report.subjectName} PDF Report`
    );
    if (out.ok) {
      notify('PDF shared successfully.', 'success');
    } else if (out.cancelled) {
      notify('Sharing cancelled.', 'info');
    } else {
      notify(out.error ?? 'Direct PDF sharing is not supported in this WebView. Use Download PDF.', 'warning');
    }
  };

  /* ---------- HTML Report Actions ---------- */
  const handleDownloadHtml = async () => {
    const filename = buildReportFileName(report.classLabel, report.subjectName, report.dateLabel, 'html');
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const out = await downloadBlob(blob, filename);
    if (out.ok) {
      notify(`HTML report download started: ${filename}`, 'success');
    } else {
      notify(out.error ?? 'Could not download HTML file.', 'error');
    }
  };

  const handleShareHtml = async () => {
    const filename = buildReportFileName(report.classLabel, report.subjectName, report.dateLabel, 'html');
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const out = await shareBlobFile(
      blob,
      filename,
      `Class ${report.classLabel} ${report.subjectName} HTML Report`
    );
    if (out.ok) {
      notify('HTML report shared.', 'success');
    } else if (out.cancelled) {
      notify('Sharing cancelled.', 'info');
    } else {
      notify(out.error ?? 'Direct file sharing is not supported. Use Download HTML.', 'warning');
    }
  };

  const handlePrintHtml = () => {
    try {
      const win = iframeRef.current?.contentWindow;
      if (win) {
        win.focus();
        win.print();
        return;
      }
    } catch {
      // fall through
    }
    notify('Print preview unavailable here. Download the HTML or PDF report to print.', 'info');
  };

  /* ---------- PNG Report Actions ---------- */
  const handleDownloadPng = async () => {
    const res = pngResult ?? (await buildPng());
    if (!res) return;
    const filename = buildReportFileName(report.classLabel, report.subjectName, report.dateLabel, 'png');
    const out = await downloadBlob(res.blob, filename);
    if (out.ok) {
      notify(`PNG image download started: ${filename}`, 'success');
    } else {
      notify(out.error ?? 'Could not download PNG image.', 'error');
    }
  };

  const handleSharePng = async () => {
    const res = pngResult ?? (await buildPng());
    if (!res) return;
    const filename = buildReportFileName(report.classLabel, report.subjectName, report.dateLabel, 'png');
    const out = await shareBlobFile(
      res.blob,
      filename,
      `Class ${report.classLabel} ${report.subjectName} Result Image`
    );
    if (out.ok) {
      notify('PNG image shared successfully.', 'success');
    } else if (out.cancelled) {
      notify('Sharing cancelled.', 'info');
    } else {
      notify(out.error ?? 'Direct image sharing is not supported in this WebView. Use Download PNG.', 'warning');
    }
  };

  /* ---------- Edit & Delete Report ---------- */
  const handleEditMarks = async () => {
    const draft: ActiveDraft = {
      id: generateId('draft'),
      editingReportId: report.id,
      classId: report.classId,
      classGrade: report.classGrade,
      classSection: report.classSection,
      classLabel: report.classLabel,
      teacherId: report.teacherId,
      teacherName: report.teacherName,
      subjectName: report.subjectName,
      testTitle: report.testTitle,
      totalMarks: report.totalMarks,
      passingMarks: report.passingMarks,
      createdAt: report.createdAt,
      dateLabel: report.dateLabel,
      timeLabel: report.timeLabel,
      dayLabel: report.dayLabel,
      updatedAt: new Date().toISOString(),
      rows: report.entries.map((e) => ({
        studentId: e.studentId,
        studentName: e.studentName,
        status: e.status,
        rawMarks: e.status === 'GIVEN' && e.obtainedMarks !== null ? formatCleanNumber(e.obtainedMarks, 2) : '',
      })),
    };
    await setDraft(draft, true);
    navigate('marks-entry');
  };

  const handleDeleteReport = async () => {
    const ok = await confirm({
      title: 'Delete This Test Report?',
      message: `Permanently delete the Class ${report.classLabel} — ${report.subjectName} report from ${report.dateLabel}? Your saved class and student list will not be deleted.`,
      confirmLabel: 'Delete Report',
      destructive: true,
    });
    if (!ok) return;
    const res = await deleteReport(report.id);
    if (res.ok) {
      notify('Report deleted from history.', 'success');
      navigate('history', { replace: true });
    } else {
      notify(res.error ?? 'Failed to delete report.', 'error');
    }
  };

  const tabs: Array<{ id: ReportTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'text', label: 'Text Report', icon: FileText },
    { id: 'pdf', label: 'PDF', icon: FileDown },
    { id: 'html', label: 'HTML', icon: Code2 },
    { id: 'png', label: 'PNG Image', icon: ImageIcon },
    { id: 'table', label: 'Ranked Table', icon: Table2 },
  ];

  return (
    <div className="space-y-4 animate-screen">
      {/* Report Metadata Header */}
      <section className="tp-card p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--accent-gold)' }}>
              {report.schoolName} &middot; {report.schoolLocation}
            </div>
            <div className="flex items-center gap-2 flex-wrap mt-1">
              <span
                className="text-xs font-bold px-2.5 py-0.5 rounded-md tabular-nums"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                Class {report.classLabel}
              </span>
              <h2 className="text-lg font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                {report.subjectName}
              </h2>
              {report.testTitle && (
                <span className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                  &mdash; {report.testTitle}
                </span>
              )}
            </div>
            <div className="text-xs mt-1.5 flex flex-wrap gap-x-3 gap-y-1 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              <span>{formatTeacherName(report.teacherName)}</span>
              <span>&middot;</span>
              <span>
                {report.dayLabel}, {report.dateLabel} ({report.timeLabel})
              </span>
              <span>&middot;</span>
              <span>
                Total: <strong style={{ color: 'var(--text-primary)' }}>{totalStr}</strong> / Passing:{' '}
                <strong style={{ color: 'var(--text-primary)' }}>{passingStr}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleEditMarks()}
              className="tp-btn tp-btn-secondary text-xs py-2 px-3"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Marks
            </button>
            <button
              type="button"
              onClick={() => void handleDeleteReport()}
              className="tp-btn tp-btn-danger p-2.5"
              aria-label="Delete report"
              title="Delete report"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Summary Panel */}
      <SummaryPanel
        summary={computed.summary}
        totalMarks={report.totalMarks}
        decimals={decimals}
        collapsible
        defaultExpanded={false}
      />

      {/* Format Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="tp-btn text-xs sm:text-sm whitespace-nowrap px-3.5 py-2.5 shrink-0"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                borderColor: active ? 'var(--accent)' : 'var(--border-strong)',
              }}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB A: SIMPLE TEXT REPORT */}
      {activeTab === 'text' && (
        <section className="tp-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Simple Text Report (WhatsApp &amp; Messaging Ready)
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Clean plain text with every student, dense ranking, summary, and teacher verification.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRegenerateText}
              className="tp-btn tp-btn-secondary text-xs py-2 px-3 self-start sm:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {textGeneratedCount <= 1 ? 'Generate Text Report' : 'Regenerate'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button type="button" onClick={() => void handleShareText()} className="tp-btn tp-btn-primary text-xs">
              <Share2 className="w-4 h-4" />
              Share Text
            </button>
            <button type="button" onClick={() => void handleCopyText()} className="tp-btn tp-btn-secondary text-xs">
              {copiedFlag ? <Check className="w-4 h-4" style={{ color: 'var(--status-pass)' }} /> : <Copy className="w-4 h-4" />}
              {copiedFlag ? 'Copied!' : 'Copy Report'}
            </button>
            <button type="button" onClick={() => void handleDownloadTxt()} className="tp-btn tp-btn-secondary text-xs">
              <Download className="w-4 h-4" />
              Download TXT
            </button>
            <button type="button" onClick={handleRegenerateText} className="tp-btn tp-btn-secondary text-xs">
              <RefreshCw className="w-4 h-4" />
              Regenerate
            </button>
          </div>

          <div
            className="rounded-xl border p-4 overflow-x-auto max-h-[540px] overflow-y-auto"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-strong)' }}
          >
            <pre
              className="font-mono-report text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words m-0 select-all"
              style={{ color: 'var(--text-primary)' }}
            >
              {textContent}
            </pre>
          </div>
        </section>
      )}

      {/* TAB B: PDF REPORT */}
      {activeTab === 'pdf' && (
        <section className="tp-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Professional A4 PDF Report
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Generated offline with automatic page breaks, repeated table headers, and page numbers.
              </p>
            </div>
            {pdfResult && (
              <span
                className="text-xs font-semibold px-3 py-1 rounded-full tabular-nums self-start sm:self-auto"
                style={{ backgroundColor: 'var(--status-pass-bg)', color: 'var(--status-pass)' }}
              >
                Ready &middot; {pdfResult.pageCount} page{pdfResult.pageCount === 1 ? '' : 's'} &middot;{' '}
                {Math.max(1, Math.round(pdfResult.blob.size / 1024))} KB
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pdfBusy}
              onClick={() => void handleDownloadPdf()}
              className="tp-btn tp-btn-primary text-xs sm:text-sm"
            >
              {pdfBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Download PDF
            </button>
            <button
              type="button"
              disabled={pdfBusy}
              onClick={() => void handleSharePdf()}
              className="tp-btn tp-btn-secondary text-xs sm:text-sm"
            >
              <Share2 className="w-4 h-4" />
              Share PDF
            </button>
            <button
              type="button"
              disabled={pdfBusy}
              onClick={() => void buildPdf()}
              className="tp-btn tp-btn-secondary text-xs sm:text-sm"
            >
              <RefreshCw className="w-4 h-4" />
              Regenerate
            </button>
          </div>

          {pdfError && (
            <p className="text-xs font-semibold" style={{ color: 'var(--status-fail)' }}>
              {pdfError}
            </p>
          )}

          {/* Clean paper-style layout preview (compatible with all Android WebViews, unlike PDF plugin embeds) */}
          <div className="rounded-xl border overflow-hidden bg-white text-slate-900 shadow-sm" style={{ borderColor: 'var(--border-strong)' }}>
            <div className="px-5 py-5 text-center text-white" style={{ background: 'linear-gradient(135deg, #0f1f38 0%, #1b3154 100%)', borderBottom: '4px solid #c8962e' }}>
              <div className="text-lg font-extrabold tracking-wider uppercase">{report.schoolName}</div>
              <div className="text-xs font-semibold tracking-[0.2em] text-amber-200 mt-0.5 uppercase">
                {report.schoolLocation}
              </div>
              <div className="text-[11px] font-bold tracking-widest uppercase mt-2 opacity-95">
                TEST RESULT REPORT{report.testTitle ? ` — ${report.testTitle}` : ''}
              </div>
            </div>
            <div className="p-4 sm:p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div><div className="text-[10px] font-bold text-slate-500 uppercase">Class</div><div className="font-bold text-slate-900">{report.classLabel}</div></div>
                <div><div className="text-[10px] font-bold text-slate-500 uppercase">Subject</div><div className="font-bold text-slate-900 break-words">{report.subjectName}</div></div>
                <div><div className="text-[10px] font-bold text-slate-500 uppercase">Teacher</div><div className="font-bold text-slate-900 break-words">{formatTeacherName(report.teacherName)}</div></div>
                <div><div className="text-[10px] font-bold text-slate-500 uppercase">Date / Day</div><div className="font-bold text-slate-900">{report.dateLabel} ({report.dayLabel})</div></div>
                <div><div className="text-[10px] font-bold text-slate-500 uppercase">Time</div><div className="font-bold text-slate-900">{report.timeLabel}</div></div>
                <div><div className="text-[10px] font-bold text-slate-500 uppercase">Total Marks</div><div className="font-bold text-slate-900 tabular-nums">{totalStr}</div></div>
                <div><div className="text-[10px] font-bold text-slate-500 uppercase">Passing Marks</div><div className="font-bold text-slate-900 tabular-nums">{passingStr}</div></div>
                <div><div className="text-[10px] font-bold text-slate-500 uppercase">PDF Pages</div><div className="font-bold text-slate-900 tabular-nums">{pdfResult ? `${pdfResult.pageCount} (${pdfResult.mode === 'vector' ? 'Vector' : 'Unicode'})` : 'Preparing...'}</div></div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs tabular-nums">
                  <thead>
                    <tr className="bg-slate-800 text-white text-[10.5px] uppercase">
                      <th className="p-2 border border-slate-800 text-center w-9">#</th>
                      <th className="p-2 border border-slate-800 text-left">Student Name</th>
                      <th className="p-2 border border-slate-800 text-right">Marks</th>
                      <th className="p-2 border border-slate-800 text-right">Percent</th>
                      <th className="p-2 border border-slate-800 text-center">Grade</th>
                      <th className="p-2 border border-slate-800 text-center">Position</th>
                      <th className="p-2 border border-slate-800 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computed.sortedResults.map((s, idx) => (
                      <tr key={s.studentId} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                        <td className="p-2 border border-slate-300 text-center text-slate-600">{idx + 1}</td>
                        <td className="p-2 border border-slate-300 font-medium text-slate-900 break-words">{s.studentName}</td>
                        <td className="p-2 border border-slate-300 text-right font-semibold">
                          {s.obtainedMarks !== null ? `${formatCleanNumber(s.obtainedMarks, 2)}/${totalStr}` : '—'}
                        </td>
                        <td className="p-2 border border-slate-300 text-right">
                          {s.percentage !== null ? formatPercentage(s.percentage, decimals) : '—'}
                        </td>
                        <td className="p-2 border border-slate-300 text-center font-bold">{s.grade ?? '—'}</td>
                        <td className="p-2 border border-slate-300 text-center font-bold text-blue-900">{s.positionLabel}</td>
                        <td className="p-2 border border-slate-300 text-center font-bold">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] ${
                              s.resultStatus === 'PASS'
                                ? 'bg-green-100 text-green-800'
                                : s.resultStatus === 'FAIL'
                                ? 'bg-rose-100 text-rose-800'
                                : s.resultStatus === 'ABSENT'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {s.resultStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pt-3 border-t-2 border-slate-800 flex items-center justify-between text-slate-900 font-bold">
                <span>{formatVerifiedBy(report.teacherName)}</span>
                <span className="text-[11px] font-normal text-slate-500">
                  {pdfResult ? `Page 1 of ${pdfResult.pageCount}` : ''}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB C: STANDALONE HTML REPORT */}
      {activeTab === 'html' && (
        <section className="tp-card p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              Independent Offline HTML Report
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Self-contained printable HTML file with zero external links or dependencies.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void handleDownloadHtml()} className="tp-btn tp-btn-primary text-xs sm:text-sm">
              <Download className="w-4 h-4" />
              Download HTML
            </button>
            <button type="button" onClick={() => void handleShareHtml()} className="tp-btn tp-btn-secondary text-xs sm:text-sm">
              <Share2 className="w-4 h-4" />
              Share HTML
            </button>
            <button type="button" onClick={handlePrintHtml} className="tp-btn tp-btn-secondary text-xs sm:text-sm">
              <Printer className="w-4 h-4" />
              Print
            </button>
          </div>

          <div className="rounded-xl border overflow-hidden bg-white" style={{ borderColor: 'var(--border-strong)' }}>
            <iframe
              ref={iframeRef}
              title="HTML Report Preview"
              srcDoc={htmlContent}
              sandbox="allow-same-origin allow-modals"
              className="w-full h-[540px] border-0 block"
            />
          </div>
        </section>
      )}

      {/* TAB D: PNG IMAGE REPORT */}
      {activeTab === 'png' && (
        <section className="tp-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                High-Resolution PNG Image Report
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Rendered locally via HTML5 Canvas with full table, summary, and teacher verification.
              </p>
            </div>
            {pngResult && (
              <span
                className="text-xs font-semibold px-3 py-1 rounded-full tabular-nums self-start sm:self-auto"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                {pngResult.width}&times;{pngResult.height}px &middot;{' '}
                {Math.max(1, Math.round(pngResult.blob.size / 1024))} KB
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pngBusy}
              onClick={() => void handleDownloadPng()}
              className="tp-btn tp-btn-primary text-xs sm:text-sm"
            >
              {pngBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Download PNG
            </button>
            <button
              type="button"
              disabled={pngBusy}
              onClick={() => void handleSharePng()}
              className="tp-btn tp-btn-secondary text-xs sm:text-sm"
            >
              <Share2 className="w-4 h-4" />
              Share PNG
            </button>
            <button
              type="button"
              disabled={pngBusy}
              onClick={() => void buildPng()}
              className="tp-btn tp-btn-secondary text-xs sm:text-sm"
            >
              <RefreshCw className="w-4 h-4" />
              Regenerate
            </button>
          </div>

          {pngError && (
            <p className="text-xs font-semibold" style={{ color: 'var(--status-fail)' }}>
              {pngError}
            </p>
          )}

          {pngBusy && !pngResult ? (
            <div className="py-16 text-center" style={{ color: 'var(--text-secondary)' }}>
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
              <p className="text-xs">Rendering high-resolution PNG image...</p>
            </div>
          ) : pngResult ? (
            <div
              className="rounded-xl border p-3 overflow-auto max-h-[620px]"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-strong)' }}
            >
              <img
                src={pngResult.dataUrl}
                alt={`Class ${report.classLabel} ${report.subjectName} PNG Result Report`}
                className="w-full max-w-3xl mx-auto h-auto rounded-lg shadow-md block"
              />
            </div>
          ) : null}
        </section>
      )}

      {/* TAB E: INTERACTIVE RANKED RESULT TABLE */}
      {activeTab === 'table' && (
        <section className="tp-card p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              Sorted Result Table (PASS &rarr; FAIL &rarr; ABSENT &rarr; NOT GIVEN)
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Dense ranking applies to passing students only. Tied scores share the same position.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse tabular-nums">
              <thead>
                <tr
                  className="text-[11px] uppercase tracking-wider border-b"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
                >
                  <th className="py-2.5 px-2 text-center w-10">#</th>
                  <th className="py-2.5 px-2 text-left">Student Name</th>
                  <th className="py-2.5 px-2 text-right">Marks</th>
                  <th className="py-2.5 px-2 text-right">%</th>
                  <th className="py-2.5 px-2 text-center">Grade</th>
                  <th className="py-2.5 px-2 text-center">Position</th>
                  <th className="py-2.5 px-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {computed.sortedResults.map((s, idx) => (
                  <tr key={s.studentId} className="hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="py-2.5 px-2 text-center" style={{ color: 'var(--text-muted)' }}>
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-2 font-medium break-words" style={{ color: 'var(--text-primary)' }}>
                      {s.studentName}
                    </td>
                    <td className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">
                      {s.obtainedMarks !== null ? `${formatCleanNumber(s.obtainedMarks, 2)}/${totalStr}` : '—'}
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap">
                      {s.percentage !== null ? formatPercentage(s.percentage, decimals) : '—'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-bold">{s.grade ?? '—'}</td>
                    <td
                      className="py-2.5 px-2 text-center font-bold"
                      style={{ color: s.position !== null ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                    >
                      {s.positionLabel}
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <StatusBadge status={s.resultStatus} compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            className="pt-3 border-t text-xs sm:text-sm font-bold flex items-center justify-between flex-wrap gap-2"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <span>{formatVerifiedBy(report.teacherName)}</span>
            <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
              {report.dateLabel} &middot; {report.dayLabel}
            </span>
          </div>
        </section>
      )}
    </div>
  );
};
