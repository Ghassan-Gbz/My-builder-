import React, { useMemo, useState } from 'react';
import {
  ClipboardPlus,
  CopyPlus,
  ExternalLink,
  History,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { evaluateStoredEntries } from '../engine/calculations';
import type { ActiveDraft, TestReportRecord } from '../types';
import {
  formatCleanNumber,
  formatLocalDateTime,
  formatPercentage,
  formatTeacherName,
  generateId,
} from '../utils/format';

export const HistoryScreen: React.FC = () => {
  const {
    reports,
    settings,
    setDraft,
    deleteReport,
    clearAllReports,
    confirm,
    notify,
    navigate,
  } = useApp();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');

  const classOptions = useMemo(() => {
    const labels = new Set<string>();
    for (const r of reports) labels.add(r.classLabel);
    return Array.from(labels);
  }, [reports]);

  const enriched = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return reports
      .filter((r) => {
        if (classFilter !== 'ALL' && r.classLabel !== classFilter) return false;
        if (!q) return true;
        return (
          r.subjectName.toLocaleLowerCase().includes(q) ||
          r.classLabel.toLocaleLowerCase().includes(q) ||
          r.teacherName.toLocaleLowerCase().includes(q) ||
          r.testTitle.toLocaleLowerCase().includes(q) ||
          r.dateLabel.toLocaleLowerCase().includes(q)
        );
      })
      .map((report) => {
        const { summary } = evaluateStoredEntries({
          entries: report.entries,
          totalMarks: report.totalMarks,
          passingMarks: report.passingMarks,
          gradeRules: report.gradeRulesSnapshot,
        });
        return { report, summary };
      });
  }, [reports, search, classFilter]);

  const handleDelete = async (report: TestReportRecord) => {
    const ok = await confirm({
      title: 'Delete Report?',
      message: `Delete Class ${report.classLabel} — ${report.subjectName} (${report.dateLabel}) from Report History? This cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    const res = await deleteReport(report.id);
    if (res.ok) notify('Report deleted.', 'success');
    else notify(res.error ?? 'Could not delete report.', 'error');
  };

  const handleClearAll = async () => {
    if (reports.length === 0) return;
    const ok = await confirm({
      title: 'Clear All Report History?',
      message: `This will permanently delete all ${reports.length} saved report${reports.length === 1 ? '' : 's'}. Your saved classes, students, teachers, and subjects will NOT be deleted.`,
      confirmLabel: 'Clear All Reports',
      destructive: true,
      requireCheckboxLabel: `I understand all ${reports.length} saved report(s) will be permanently removed.`,
    });
    if (!ok) return;
    const res = await clearAllReports();
    if (res.ok) notify('All report history cleared.', 'success');
    else notify(res.error ?? 'Failed to clear report history.', 'error');
  };

  const handleNewTestFromRoster = async (report: TestReportRecord) => {
    const dt = formatLocalDateTime(new Date());
    const draft: ActiveDraft = {
      id: generateId('draft'),
      editingReportId: null,
      classId: report.classId,
      classGrade: report.classGrade,
      classSection: report.classSection,
      classLabel: report.classLabel,
      teacherId: report.teacherId,
      teacherName: report.teacherName,
      subjectName: report.subjectName,
      testTitle: '',
      totalMarks: report.totalMarks,
      passingMarks: report.passingMarks,
      createdAt: dt.iso,
      dateLabel: dt.dateLabel,
      timeLabel: dt.timeLabel,
      dayLabel: dt.dayLabel,
      updatedAt: dt.iso,
      rows: report.entries.map((e) => ({
        studentId: e.studentId,
        studentName: e.studentName,
        status: 'GIVEN',
        rawMarks: '',
      })),
    };
    await setDraft(draft, true);
    notify('Started a new test with the same student list (previous report untouched).', 'info');
    navigate('marks-entry');
  };

  return (
    <div className="space-y-4 animate-screen">
      {/* Toolbar */}
      <section className="tp-card p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              Saved Test Reports ({reports.length})
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Reopen any report to preview, copy, share, or export as Text, PDF, HTML, or PNG.
            </p>
          </div>
          {reports.length > 0 && (
            <button
              type="button"
              onClick={() => void handleClearAll()}
              className="tp-btn tp-btn-danger text-xs py-2 self-start sm:self-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear History
            </button>
          )}
        </div>

        {reports.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-2.5 mt-3.5">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by subject, class, teacher, or date..."
                className="tp-input pl-9 pr-8 py-2 text-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="tp-input sm:w-44 py-2 text-sm"
              aria-label="Filter by class"
            >
              <option value="ALL">All Classes</option>
              {classOptions.map((lbl) => (
                <option key={lbl} value={lbl}>
                  Class {lbl}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* Report List */}
      {reports.length === 0 ? (
        <div className="tp-card p-8 text-center">
          <History className="w-10 h-10 mx-auto mb-2.5" style={{ color: 'var(--text-muted)' }} />
          <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            Report History Is Empty
          </h3>
          <p className="text-xs mt-1 max-w-xs mx-auto" style={{ color: 'var(--text-secondary)' }}>
            Every test report you save is archived here automatically without overwriting older reports.
          </p>
          <button type="button" onClick={() => navigate('new-test')} className="tp-btn tp-btn-primary mt-4 text-xs">
            <ClipboardPlus className="w-4 h-4" />
            Create First Test Report
          </button>
        </div>
      ) : enriched.length === 0 ? (
        <div className="tp-card p-6 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
          No saved reports match your current search or class filter.
        </div>
      ) : (
        <div className="space-y-3">
          {enriched.map(({ report, summary }) => (
            <article key={report.id} className="tp-card p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-md tabular-nums"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                    >
                      Class {report.classLabel}
                    </span>
                    <h3 className="text-base font-bold break-words" style={{ color: 'var(--text-primary)' }}>
                      {report.subjectName}
                    </h3>
                    {report.testTitle && (
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        &mdash; {report.testTitle}
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-1 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {formatTeacherName(report.teacherName)} &middot; {report.dayLabel}, {report.dateLabel} ({report.timeLabel}) &middot; Marks:{' '}
                    {formatCleanNumber(report.totalMarks, 2)} (Pass: {formatCleanNumber(report.passingMarks, 2)})
                  </p>
                </div>

                <div className="text-left sm:text-right shrink-0 tabular-nums">
                  <div className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    {summary.passPercentage !== null
                      ? `${formatPercentage(summary.passPercentage, settings.reportPreferences.percentageDecimals)} Pass`
                      : 'No scored'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {summary.totalStudents} student{summary.totalStudents === 1 ? '' : 's'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums">
                  <span
                    className="px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--status-pass-bg)', color: 'var(--status-pass)' }}
                  >
                    {summary.passedCount} Pass
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--status-fail-bg)', color: 'var(--status-fail)' }}
                  >
                    {summary.failedCount} Fail
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--status-absent-bg)', color: 'var(--status-absent)' }}
                  >
                    {summary.absentCount} Absent
                  </span>
                  {summary.notGivenCount > 0 && (
                    <span
                      className="px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--status-notgiven-bg)', color: 'var(--status-notgiven)' }}
                    >
                      {summary.notGivenCount} Not Given
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => void handleNewTestFromRoster(report)}
                    className="tp-btn tp-btn-secondary text-xs py-1.5 px-2.5 min-h-[34px]"
                    title="Create a new test with the same students"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    Reuse List
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'report-view', reportId: report.id })}
                    className="tp-btn tp-btn-primary text-xs py-1.5 px-3 min-h-[34px]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Report
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(report)}
                    className="tp-btn tp-btn-danger p-2 min-h-[34px]"
                    aria-label={`Delete ${report.subjectName} report`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
