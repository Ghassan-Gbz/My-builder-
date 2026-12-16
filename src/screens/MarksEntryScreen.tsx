import React, { memo, useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  FileText,
  Search,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { SummaryPanel } from '../components/SummaryPanel';
import { useApp } from '../context/AppContext';
import { evaluateDraftRows } from '../engine/calculations';
import type {
  ActiveDraft,
  ComputedStudentResult,
  MarksEntryRow,
  StoredStudentEntry,
  StudentStatus,
  TestReportRecord,
} from '../types';
import {
  formatCleanNumber,
  formatLocalDateTime,
  formatPercentage,
  formatTeacherName,
  generateId,
  normalizeKey,
} from '../utils/format';
import { validatePersonName } from '../utils/validation';

interface StudentMarkRowProps {
  index: number;
  row: MarksEntryRow;
  computed: ComputedStudentResult;
  totalMarks: number;
  allowDecimals: boolean;
  decimals: 1 | 2;
  onMarksChange: (studentId: string, raw: string) => void;
  onStatusChange: (studentId: string, status: StudentStatus) => void;
  onAdvanceFocus: (studentId: string) => void;
  registerInput: (studentId: string, el: HTMLInputElement | null) => void;
}

const STATUS_OPTIONS: Array<{ value: StudentStatus; shortLabel: string }> = [
  { value: 'GIVEN', shortLabel: 'Given' },
  { value: 'ABSENT', shortLabel: 'Absent' },
  { value: 'NOT GIVEN', shortLabel: 'Not Given' },
];

const StudentMarkRow = memo<StudentMarkRowProps>(
  ({
    index,
    row,
    computed,
    totalMarks,
    allowDecimals,
    decimals,
    onMarksChange,
    onStatusChange,
    onAdvanceFocus,
    registerInput,
  }) => {
    const isGiven = row.status === 'GIVEN';
    const hasError = Boolean(computed.marksError);
    const totalStr = formatCleanNumber(totalMarks, 2);

    const handleInputFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      const target = e.currentTarget;
      // Gently keep active row visible above Android software keyboard without jarring jumps
      window.setTimeout(() => {
        try {
          target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } catch {
          // ignore
        }
      }, 160);
    };

    return (
      <div
        className="tp-card p-3 sm:p-3.5 transition-colors"
        style={
          hasError
            ? { borderColor: 'var(--status-fail)' }
            : computed.resultStatus === 'PASS' && computed.position === 1
            ? { borderColor: 'rgba(226, 169, 59, 0.42)' }
            : undefined
        }
      >
        <div className="flex flex-col md:flex-row md:items-center gap-2.5 md:gap-4">
          {/* Student name & live rank */}
          <div className="flex items-center justify-between gap-2 md:flex-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="text-xs font-bold tabular-nums w-6 text-right shrink-0"
                style={{ color: 'var(--text-muted)' }}
              >
                {index + 1}.
              </span>
              <span className="text-sm font-semibold break-words leading-snug" style={{ color: 'var(--text-primary)' }}>
                {row.studentName}
              </span>
              {computed.position !== null && (
                <span
                  className="inline-flex items-center gap-0.5 text-[10.5px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums shrink-0"
                  style={{
                    backgroundColor: computed.position <= 3 ? 'var(--accent-gold-soft)' : 'var(--accent-soft)',
                    color: computed.position <= 3 ? 'var(--accent-gold)' : 'var(--accent-text)',
                  }}
                >
                  {computed.position <= 3 && <Award className="w-3 h-3" />}
                  {computed.positionLabel}
                </span>
              )}
            </div>

            {/* Mobile inline status badge */}
            <div className="md:hidden shrink-0">
              <StatusBadge status={computed.resultStatus} compact />
            </div>
          </div>

          {/* Controls row: Marks input + Status segmented + Calculated outputs */}
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between md:justify-end gap-2 sm:gap-2.5">
            {/* Obtained Marks Input */}
            <div className="flex flex-col shrink-0">
              <div className="relative flex items-center">
                <input
                  ref={(el) => registerInput(row.studentId, el)}
                  type="text"
                  inputMode={allowDecimals ? 'decimal' : 'numeric'}
                  enterKeyHint="next"
                  disabled={!isGiven}
                  value={isGiven ? row.rawMarks : ''}
                  placeholder={isGiven ? '0' : '—'}
                  aria-label={`Marks for ${row.studentName}`}
                  onFocus={handleInputFocus}
                  onChange={(e) => {
                    const val = e.target.value;
                    // Allow digits, optional single dot (even when decimals off so user sees clear error if attempted)
                    if (/^[0-9.]*$/.test(val)) {
                      onMarksChange(row.studentId, val);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onAdvanceFocus(row.studentId);
                    }
                  }}
                  className="tp-input w-[96px] sm:w-[104px] py-2 pl-2.5 pr-9 text-right text-sm font-bold tabular-nums"
                  style={
                    hasError
                      ? { borderColor: 'var(--status-fail)', color: 'var(--status-fail)' }
                      : undefined
                  }
                />
                <span
                  className="absolute right-2.5 text-[11px] font-medium tabular-nums pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                >
                  /{totalStr}
                </span>
              </div>
              {hasError && (
                <span className="text-[10px] font-bold mt-0.5 text-right" style={{ color: 'var(--status-fail)' }}>
                  {computed.marksError}
                </span>
              )}
            </div>

            {/* Status Selector */}
            <div
              className="inline-flex rounded-xl p-0.5 border shrink-0"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
              role="group"
              aria-label={`Status for ${row.studentName}`}
            >
              {STATUS_OPTIONS.map((opt) => {
                const active = row.status === opt.value;
                let activeStyle: React.CSSProperties = { color: 'var(--text-muted)' };
                if (active) {
                  if (opt.value === 'GIVEN') {
                    activeStyle = {
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    };
                  } else if (opt.value === 'ABSENT') {
                    activeStyle = {
                      backgroundColor: 'var(--status-absent-bg)',
                      color: 'var(--status-absent)',
                    };
                  } else {
                    activeStyle = {
                      backgroundColor: 'var(--status-notgiven-bg)',
                      color: 'var(--text-primary)',
                    };
                  }
                }
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onStatusChange(row.studentId, opt.value)}
                    className="px-2 sm:px-2.5 py-1.5 rounded-[10px] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap min-h-[34px]"
                    style={activeStyle}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Calculated Percentage + Grade */}
            <div className="flex items-center gap-2 ml-auto sm:ml-0 shrink-0 tabular-nums">
              <div className="text-right min-w-[54px]">
                <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                  {computed.percentage !== null ? formatPercentage(computed.percentage, decimals) : '—'}
                </div>
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Grade: <strong style={{ color: 'var(--text-secondary)' }}>{computed.grade ?? '—'}</strong>
                </div>
              </div>

              <div className="hidden md:flex min-w-[82px] justify-end">
                <StatusBadge status={computed.resultStatus} compact />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

StudentMarkRow.displayName = 'StudentMarkRow';

export const MarksEntryScreen: React.FC = () => {
  const {
    activeDraft,
    classes,
    settings,
    setDraft,
    addStudent,
    saveReport,
    confirm,
    notify,
    navigate,
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'PASS' | 'FAIL' | 'ABSENT' | 'NOT GIVEN'>('ALL');
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [saveToClassRoster, setSaveToClassRoster] = useState(true);
  const [showEditConfig, setShowEditConfig] = useState(false);
  const [editTotal, setEditTotal] = useState('');
  const [editPassing, setEditPassing] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [pendingModalOpen, setPendingModalOpen] = useState(false);
  const [savingReport, setSavingReport] = useState(false);

  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const draftRef = useRef<ActiveDraft | null>(activeDraft);
  draftRef.current = activeDraft;

  const registerInput = useCallback((studentId: string, el: HTMLInputElement | null) => {
    if (el) inputRefs.current.set(studentId, el);
    else inputRefs.current.delete(studentId);
  }, []);

  const evaluation = useMemo(() => {
    if (!activeDraft) return null;
    return evaluateDraftRows({
      rows: activeDraft.rows,
      totalMarks: activeDraft.totalMarks,
      passingMarks: activeDraft.passingMarks,
      allowDecimalMarks: settings.allowDecimalMarks,
      gradeRules: settings.gradeRules,
    });
  }, [activeDraft, settings.allowDecimalMarks, settings.gradeRules]);

  const indexById = useMemo(() => {
    const map = new Map<string, number>();
    if (!activeDraft) return map;
    activeDraft.rows.forEach((r, i) => map.set(r.studentId, i));
    return map;
  }, [activeDraft]);

  const filteredRows = useMemo(() => {
    if (!activeDraft || !evaluation) return [];
    const q = search.trim().toLocaleLowerCase();
    return activeDraft.rows.filter((row) => {
      if (q && !row.studentName.toLocaleLowerCase().includes(q)) return false;
      if (statusFilter !== 'ALL') {
        const comp = evaluation.byStudentId.get(row.studentId);
        if (!comp || comp.resultStatus !== statusFilter) return false;
      }
      return true;
    });
  }, [activeDraft, evaluation, search, statusFilter]);

  const handleMarksChange = useCallback(
    (studentId: string, raw: string) => {
      const curr = draftRef.current;
      if (!curr) return;
      const nextRows = curr.rows.map((r) =>
        r.studentId === studentId ? { ...r, rawMarks: raw, lastGivenMarks: raw } : r
      );
      const nextDraft = { ...curr, rows: nextRows, updatedAt: new Date().toISOString() };
      draftRef.current = nextDraft;
      void setDraft(nextDraft);
    },
    [setDraft]
  );

  const handleStatusChange = useCallback(
    (studentId: string, status: StudentStatus) => {
      const curr = draftRef.current;
      if (!curr) return;
      const nextRows = curr.rows.map((r) => {
        if (r.studentId !== studentId) return r;
        if (status === 'GIVEN') {
          return {
            ...r,
            status,
            rawMarks: r.rawMarks || r.lastGivenMarks || '',
          };
        }
        return {
          ...r,
          status,
          lastGivenMarks: r.status === 'GIVEN' && r.rawMarks ? r.rawMarks : r.lastGivenMarks,
          rawMarks: '',
        };
      });
      const nextDraft = { ...curr, rows: nextRows, updatedAt: new Date().toISOString() };
      draftRef.current = nextDraft;
      void setDraft(nextDraft);
    },
    [setDraft]
  );

  const handleAdvanceFocus = useCallback(
    (currentStudentId: string) => {
      const idx = filteredRows.findIndex((r) => r.studentId === currentStudentId);
      if (idx < 0) return;
      for (let i = idx + 1; i < filteredRows.length; i++) {
        if (filteredRows[i].status === 'GIVEN') {
          const el = inputRefs.current.get(filteredRows[i].studentId);
          if (el) {
            el.focus();
            el.select();
            return;
          }
        }
      }
      // End of list — dismiss keyboard cleanly
      inputRefs.current.get(currentStudentId)?.blur();
    },
    [filteredRows]
  );

  if (!activeDraft || !evaluation) {
    return (
      <div className="tp-card p-8 text-center animate-screen">
        <FileText className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
          No Active Test in Progress
        </h2>
        <p className="text-xs sm:text-sm mt-1.5 max-w-sm mx-auto" style={{ color: 'var(--text-secondary)' }}>
          Start a new test to load your class roster and enter student marks.
        </p>
        <button type="button" onClick={() => navigate('new-test')} className="tp-btn tp-btn-primary mt-5">
          Create New Test Report
        </button>
      </div>
    );
  }

  const classExists = classes.some((c) => c.id === activeDraft.classId);

  const handleAddStudentToTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validatePersonName(newStudentName, 'Student name');
    if (!check.valid || !check.value) {
      notify(check.error ?? 'Invalid student name.', 'error');
      return;
    }
    const name = check.value;
    const key = normalizeKey(name);
    if (activeDraft.rows.some((r) => normalizeKey(r.studentName) === key)) {
      notify(`"${name}" is already in this test list.`, 'warning');
      return;
    }

    let studentId = generateId('stu');
    if (saveToClassRoster && classExists) {
      const res = await addStudent(activeDraft.classId, name);
      if (res.ok && res.data) {
        studentId = res.data.id;
      }
    }

    const nextDraft: ActiveDraft = {
      ...activeDraft,
      updatedAt: new Date().toISOString(),
      rows: [
        ...activeDraft.rows,
        {
          studentId,
          studentName: name,
          status: 'GIVEN',
          rawMarks: '',
        },
      ],
    };
    draftRef.current = nextDraft;
    await setDraft(nextDraft, true);
    setNewStudentName('');
    setSearch('');
    setStatusFilter('ALL');
    setShowAddStudent(false);
    notify(
      saveToClassRoster && classExists
        ? `Added "${name}" to test and saved to Class ${activeDraft.classLabel}.`
        : `Added "${name}" to this test.`,
      'success'
    );
    window.setTimeout(() => {
      const el = inputRefs.current.get(studentId);
      el?.focus();
    }, 100);
  };

  const openEditConfig = () => {
    setEditTotal(String(activeDraft.totalMarks));
    setEditPassing(String(activeDraft.passingMarks));
    setEditTitle(activeDraft.testTitle);
    setShowEditConfig(true);
  };

  const applyEditConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(editTotal.trim());
    const passing = Number(editPassing.trim());
    if (!Number.isFinite(total) || total <= 0 || total > 10000) {
      notify('Total marks must be greater than zero (max 10,000).', 'error');
      return;
    }
    if (!Number.isFinite(passing) || passing < 0 || passing > total) {
      notify('Passing marks must be between 0 and total marks.', 'error');
      return;
    }
    if (!settings.allowDecimalMarks && (!Number.isInteger(total) || !Number.isInteger(passing))) {
      notify('Whole numbers only (enable decimal marks in Settings).', 'error');
      return;
    }

    await setDraft(
      {
        ...activeDraft,
        totalMarks: Number(total.toFixed(2)),
        passingMarks: Number(passing.toFixed(2)),
        testTitle: editTitle.trim(),
        updatedAt: new Date().toISOString(),
      },
      true
    );
    setShowEditConfig(false);
    notify('Test configuration updated. Results recalculated.', 'success');
  };

  const finalizeAndSave = async (options: { markBlankAsNotGiven?: boolean; saveAsNew?: boolean } = {}) => {
    if (activeDraft.rows.length === 0) {
      notify('Please add at least one student before generating a report.', 'warning');
      return;
    }

    if (evaluation.summary.invalidStudents > 0) {
      const firstInvalid = evaluation.rowResults.find((r) => Boolean(r.marksError));
      if (firstInvalid) {
        setSearch('');
        setStatusFilter('ALL');
        window.setTimeout(() => {
          const el = inputRefs.current.get(firstInvalid.studentId);
          el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
          el?.focus();
        }, 80);
      }
      notify(`Please fix ${evaluation.summary.invalidStudents} invalid mark entry(s) first.`, 'error');
      return;
    }

    const blankCount = evaluation.summary.pendingStudents;
    if (blankCount > 0 && !options.markBlankAsNotGiven) {
      setPendingModalOpen(true);
      return;
    }

    setSavingReport(true);
    try {
      const entries: StoredStudentEntry[] = evaluation.rowResults.map((res) => {
        if (res.resultStatus === 'ABSENT') {
          return {
            studentId: res.studentId,
            studentName: res.studentName,
            status: 'ABSENT',
            obtainedMarks: null,
          };
        }
        if (res.resultStatus === 'NOT GIVEN' || res.resultStatus === 'PENDING' || res.obtainedMarks === null) {
          return {
            studentId: res.studentId,
            studentName: res.studentName,
            status: 'NOT GIVEN',
            obtainedMarks: null,
          };
        }
        return {
          studentId: res.studentId,
          studentName: res.studentName,
          status: 'GIVEN',
          obtainedMarks: res.obtainedMarks,
        };
      });

      const isUpdatingExisting = Boolean(activeDraft.editingReportId) && !options.saveAsNew;
      const dt = formatLocalDateTime(new Date());

      const reportRecord: TestReportRecord = {
        id: isUpdatingExisting ? (activeDraft.editingReportId as string) : generateId('rep'),
        classId: activeDraft.classId,
        classGrade: activeDraft.classGrade,
        classSection: activeDraft.classSection,
        classLabel: activeDraft.classLabel,
        teacherId: activeDraft.teacherId,
        teacherName: activeDraft.teacherName,
        subjectName: activeDraft.subjectName,
        testTitle: activeDraft.testTitle,
        totalMarks: activeDraft.totalMarks,
        passingMarks: activeDraft.passingMarks,
        allowDecimalMarks: settings.allowDecimalMarks,
        percentageDecimals: settings.reportPreferences.percentageDecimals,
        schoolName: settings.schoolName,
        schoolLocation: settings.schoolLocation,
        gradeRulesSnapshot: settings.gradeRules.map((g) => ({ ...g })),
        createdAt: isUpdatingExisting ? activeDraft.createdAt : dt.iso,
        updatedAt: dt.iso,
        dateLabel: isUpdatingExisting ? activeDraft.dateLabel : dt.dateLabel,
        timeLabel: isUpdatingExisting ? activeDraft.timeLabel : dt.timeLabel,
        dayLabel: isUpdatingExisting ? activeDraft.dayLabel : dt.dayLabel,
        entries,
      };

      const res = await saveReport(reportRecord);
      if (!res.ok || !res.data) {
        notify(res.error ?? 'Failed to save test report.', 'error');
        return;
      }

      setPendingModalOpen(false);
      await setDraft(null, true);
      notify(
        isUpdatingExisting ? 'Report updated successfully.' : 'Report saved to History.',
        'success'
      );
      navigate({ name: 'report-view', reportId: res.data.id }, { replace: true });
    } finally {
      setSavingReport(false);
    }
  };

  const jumpToFirstPending = () => {
    setPendingModalOpen(false);
    const firstPending = evaluation.rowResults.find((r) => r.resultStatus === 'PENDING');
    if (firstPending) {
      setSearch('');
      setStatusFilter('ALL');
      window.setTimeout(() => {
        const el = inputRefs.current.get(firstPending.studentId);
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        el?.focus();
      }, 90);
    }
  };

  const handleDiscard = async () => {
    const ok = await confirm({
      title: 'Discard Current Draft?',
      message: 'All unsaved marks in this draft will be discarded. Saved reports in History remain safe.',
      confirmLabel: 'Discard',
      destructive: true,
    });
    if (ok) {
      await setDraft(null, true);
      navigate('dashboard');
    }
  };

  return (
    <div className="space-y-3.5 pb-24 animate-screen">
      {/* Compact Test Info Header */}
      <section className="tp-card p-3.5 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-xs font-bold px-2 py-0.5 rounded-md tabular-nums"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                Class {activeDraft.classLabel}
              </span>
              <h2 className="text-base font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                {activeDraft.subjectName}
              </h2>
              {activeDraft.testTitle && (
                <span className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                  &mdash; {activeDraft.testTitle}
                </span>
              )}
              {activeDraft.editingReportId && (
                <span
                  className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--status-absent-bg)', color: 'var(--status-absent)' }}
                >
                  Editing
                </span>
              )}
            </div>
            <p className="text-xs mt-1 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              {formatTeacherName(activeDraft.teacherName)} &middot; Total:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{formatCleanNumber(activeDraft.totalMarks, 2)}</strong> &middot; Passing:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{formatCleanNumber(activeDraft.passingMarks, 2)}</strong> &middot;{' '}
              {activeDraft.dayLabel}, {activeDraft.dateLabel}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openEditConfig}
              className="tp-btn tp-btn-secondary text-xs py-1.5 px-3 min-h-[34px]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Edit Marks
            </button>
            <button
              type="button"
              onClick={() => setShowAddStudent((v) => !v)}
              className="tp-btn tp-btn-secondary text-xs py-1.5 px-3 min-h-[34px]"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Student
            </button>
          </div>
        </div>

        {/* Inline Edit Config Drawer */}
        {showEditConfig && (
          <form
            onSubmit={applyEditConfig}
            className="mt-3 pt-3 border-t grid grid-cols-1 sm:grid-cols-4 gap-2.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Total Marks
              </label>
              <input
                type="number"
                inputMode={settings.allowDecimalMarks ? 'decimal' : 'numeric'}
                step={settings.allowDecimalMarks ? 'any' : '1'}
                value={editTotal}
                onChange={(e) => setEditTotal(e.target.value)}
                className="tp-input py-1.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Passing Marks
              </label>
              <input
                type="number"
                inputMode={settings.allowDecimalMarks ? 'decimal' : 'numeric'}
                step={settings.allowDecimalMarks ? 'any' : '1'}
                value={editPassing}
                onChange={(e) => setEditPassing(e.target.value)}
                className="tp-input py-1.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Test Title (optional)
              </label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                maxLength={100}
                placeholder="e.g., Unit 2 Test"
                className="tp-input py-1.5 text-sm"
              />
            </div>
            <div className="flex items-end gap-1.5">
              <button type="submit" className="tp-btn tp-btn-primary flex-1 text-xs py-2 min-h-[38px]">
                <Check className="w-3.5 h-3.5" />
                Apply
              </button>
              <button
                type="button"
                onClick={() => setShowEditConfig(false)}
                className="tp-btn tp-btn-secondary p-2 min-h-[38px]"
                aria-label="Cancel config edit"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* Quick Add Student Drawer */}
        {showAddStudent && (
          <form
            onSubmit={handleAddStudentToTest}
            className="mt-3 pt-3 border-t space-y-2"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                placeholder="Enter new student name..."
                maxLength={100}
                autoFocus
                className="tp-input py-2 text-sm flex-1"
              />
              <button type="submit" className="tp-btn tp-btn-primary text-xs py-2">
                <UserPlus className="w-3.5 h-3.5" />
                Add to Test
              </button>
              <button
                type="button"
                onClick={() => setShowAddStudent(false)}
                className="tp-btn tp-btn-secondary text-xs py-2"
              >
                Cancel
              </button>
            </div>
            {classExists && (
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={saveToClassRoster}
                  onChange={(e) => setSaveToClassRoster(e.target.checked)}
                  className="w-4 h-4 accent-blue-500"
                />
                Also save permanently to Class {activeDraft.classLabel} student list
              </label>
            )}
          </form>
        )}
      </section>

      {/* Live Auto-Updating Class Summary */}
      <SummaryPanel
        summary={evaluation.summary}
        totalMarks={activeDraft.totalMarks}
        decimals={settings.reportPreferences.percentageDecimals}
        collapsible
        defaultExpanded={false}
        showPending
      />

      {/* Search & Status Filter Bar */}
      {activeDraft.rows.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find student..."
              className="tp-input pl-9 pr-8 py-2 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(['ALL', 'PENDING', 'PASS', 'FAIL', 'ABSENT', 'NOT GIVEN'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStatusFilter(f)}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: statusFilter === f ? 'var(--accent)' : 'var(--bg-surface)',
                  color: statusFilter === f ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  borderColor: statusFilter === f ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                {f === 'ALL' ? `All (${activeDraft.rows.length})` : f}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Student Marks Rows (kept in stable order while editing so typing never jumps rows) */}
      {activeDraft.rows.length === 0 ? (
        <div className="tp-card p-8 text-center">
          <UserPlus className="w-10 h-10 mx-auto mb-2.5" style={{ color: 'var(--text-muted)' }} />
          <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            No Students in This Test Yet
          </h3>
          <p className="text-xs mt-1 max-w-xs mx-auto" style={{ color: 'var(--text-secondary)' }}>
            Tap &ldquo;Add Student&rdquo; above to add students directly to this test and class roster.
          </p>
          <button
            type="button"
            onClick={() => setShowAddStudent(true)}
            className="tp-btn tp-btn-primary mt-4 text-xs"
          >
            <UserPlus className="w-4 h-4" />
            Add First Student
          </button>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="tp-card p-6 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
          No students match the active filter.
        </div>
      ) : (
        <div className="space-y-2">
          {filteredRows.map((row) => {
            const origIndex = indexById.get(row.studentId) ?? 0;
            const computed = evaluation.byStudentId.get(row.studentId)!;
            return (
              <StudentMarkRow
                key={row.studentId}
                index={origIndex}
                row={row}
                computed={computed}
                totalMarks={activeDraft.totalMarks}
                allowDecimals={settings.allowDecimalMarks}
                decimals={settings.reportPreferences.percentageDecimals}
                onMarksChange={handleMarksChange}
                onStatusChange={handleStatusChange}
                onAdvanceFocus={handleAdvanceFocus}
                registerInput={registerInput}
              />
            );
          })}
        </div>
      )}

      {/* Sticky Bottom Action Bar */}
      <div
        className="fixed bottom-0 left-0 right-0 md:left-60 z-30 border-t px-4 py-3 pb-safe backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-surface-alpha)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDiscard()}
              className="tp-btn tp-btn-ghost text-xs px-3 py-2"
            >
              Discard
            </button>
            <span className="text-xs hidden sm:inline tabular-nums" style={{ color: 'var(--text-muted)' }}>
              Auto-saved locally &middot; {evaluation.summary.appearedStudents} scored,{' '}
              {evaluation.summary.absentCount + evaluation.summary.notGivenCount} absent/not given
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {activeDraft.editingReportId && (
              <button
                type="button"
                disabled={savingReport}
                onClick={() => void finalizeAndSave({ saveAsNew: true })}
                className="tp-btn tp-btn-secondary text-xs sm:text-sm"
              >
                Save as New
              </button>
            )}
            <button
              type="button"
              disabled={savingReport || activeDraft.rows.length === 0}
              onClick={() => void finalizeAndSave()}
              className="tp-btn tp-btn-primary text-xs sm:text-sm px-5"
            >
              <FileText className="w-4 h-4" />
              {activeDraft.editingReportId ? 'Update & View Reports' : 'Save & Generate Reports'}
            </button>
          </div>
        </div>
      </div>

      {/* Pending / Blank Marks Resolution Modal */}
      {pendingModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="tp-card w-full max-w-md p-5 shadow-2xl animate-modal">
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--status-absent-bg)', color: 'var(--status-absent)' }}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                  {evaluation.summary.pendingStudents} Student{evaluation.summary.pendingStudents === 1 ? '' : 's'} Missing Marks
                </h3>
                <p className="text-xs sm:text-sm mt-1.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Empty marks are never automatically treated as zero. Choose whether to enter the missing marks or mark those blank students as <strong>NOT GIVEN</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={jumpToFirstPending}
                className="tp-btn tp-btn-secondary text-xs"
              >
                Jump to First Missing
              </button>
              <button
                type="button"
                onClick={() => void finalizeAndSave({ markBlankAsNotGiven: true })}
                className="tp-btn tp-btn-primary text-xs"
              >
                Mark Blank as NOT GIVEN
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
