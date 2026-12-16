import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  ChevronRight,
  Database,
  Download,
  FlaskConical,
  GraduationCap,
  Info,
  Palette,
  Plus,
  RotateCcw,
  Sliders,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  APP_VERSION,
  DEFAULT_GRADE_RULES,
  DEFAULT_SCHOOL_LOCATION,
  DEFAULT_SCHOOL_NAME,
} from '../constants/defaults';
import { useApp } from '../context/AppContext';
import type { BackupValidationResult, GradeRule, RouteName, ThemeId } from '../types';
import { formatCleanNumber, formatLocalDateTime, generateId, normalizeWhitespace, sanitizeFileName } from '../utils/format';
import { downloadBlob } from '../utils/sharing';
import { validateBackupJson, validateGradeRules } from '../utils/validation';

export const SettingsScreen: React.FC = () => {
  const {
    settings,
    storageMode,
    classes,
    students,
    teachers,
    subjects,
    reports,
    updateSettings,
    setTheme,
    exportBackupPayload,
    restoreFromBackup,
    clearAllReports,
    clearAllData,
    loadSampleData,
    confirm,
    notify,
    openManualCopy,
    navigate,
  } = useApp();

  // School & marks default inputs
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [schoolLocation, setSchoolLocation] = useState(settings.schoolLocation);
  const [defTotal, setDefTotal] = useState(String(settings.defaultTotalMarks));
  const [defPassing, setDefPassing] = useState(String(settings.defaultPassingMarks));

  // Grading rules editor
  const [gradeDraft, setGradeDraft] = useState<Array<{ id: string; label: string; min: string }>>(() =>
    settings.gradeRules.map((r) => ({ id: r.id, label: r.label, min: String(r.minPercentage) }))
  );
  const [gradeError, setGradeError] = useState<string | null>(null);

  // Backup import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupValidationResult | null>(null);
  const [showPasteRestore, setShowPasteRestore] = useState(false);
  const [pasteJson, setPasteJson] = useState('');

  useEffect(() => {
    setSchoolName(settings.schoolName);
    setSchoolLocation(settings.schoolLocation);
    setDefTotal(String(settings.defaultTotalMarks));
    setDefPassing(String(settings.defaultPassingMarks));
    setGradeDraft(settings.gradeRules.map((r) => ({ id: r.id, label: r.label, min: String(r.minPercentage) })));
  }, [settings]);

  const themes: Array<{ id: ThemeId; name: string; desc: string; swatch: [string, string, string] }> = [
    { id: 'obsidian', name: 'Obsidian Slate', desc: 'Dark slate & cobalt', swatch: ['#0b0f16', '#3b82f6', '#e2a93b'] },
    { id: 'emerald', name: 'Forest Charcoal', desc: 'Deep dark & emerald', swatch: ['#09110e', '#10b981', '#e0a938'] },
    { id: 'light', name: 'Daylight Paper', desc: 'Bright classroom view', swatch: ['#f2f5f9', '#1d4ed8', '#b47b14'] },
  ];

  const handleSaveGeneralPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    const sName = normalizeWhitespace(schoolName) || DEFAULT_SCHOOL_NAME;
    const sLoc = normalizeWhitespace(schoolLocation) || DEFAULT_SCHOOL_LOCATION;
    const total = Number(defTotal.trim());
    const passing = Number(defPassing.trim());

    if (!Number.isFinite(total) || total <= 0 || total > 10000) {
      notify('Default total marks must be greater than zero (max 10,000).', 'error');
      return;
    }
    if (!Number.isFinite(passing) || passing < 0 || passing > total) {
      notify('Default passing marks must be between 0 and default total marks.', 'error');
      return;
    }
    if (!settings.allowDecimalMarks && (!Number.isInteger(total) || !Number.isInteger(passing))) {
      notify('Default marks must be whole numbers while decimal marks are disabled.', 'error');
      return;
    }

    const res = await updateSettings({
      ...settings,
      schoolName: sName,
      schoolLocation: sLoc,
      defaultTotalMarks: Number(total.toFixed(2)),
      defaultPassingMarks: Number(passing.toFixed(2)),
    });
    if (res.ok) notify('Preferences saved.', 'success');
    else notify(res.error ?? 'Could not save settings.', 'error');
  };

  const toggleSetting = async (updater: (s: typeof settings) => typeof settings, label: string) => {
    const next = updater(settings);
    const res = await updateSettings(next);
    if (res.ok) notify(label, 'success');
    else notify(res.error ?? 'Failed to save setting.', 'error');
  };

  const handleSaveGrades = async () => {
    setGradeError(null);
    const parsed: GradeRule[] = gradeDraft.map((row) => ({
      id: row.id,
      label: row.label,
      minPercentage: row.min.trim() === '' ? NaN : Number(row.min.trim()),
    }));
    const check = validateGradeRules(parsed);
    if (!check.valid) {
      setGradeError(check.error ?? 'Invalid grading configuration.');
      return;
    }
    const res = await updateSettings({ ...settings, gradeRules: check.sortedRules });
    if (res.ok) {
      setGradeDraft(check.sortedRules.map((r) => ({ id: r.id, label: r.label, min: String(r.minPercentage) })));
      notify('Grading system saved.', 'success');
    } else {
      notify(res.error ?? 'Failed to save grading rules.', 'error');
    }
  };

  const handleResetGrades = async () => {
    const ok = await confirm({
      title: 'Reset Grading System?',
      message: 'Restore the default grading thresholds (A+ 90%, A 80%, B 70%, C 60%, D 50%, E 40%, F below 40%)?',
      confirmLabel: 'Reset to Default',
    });
    if (!ok) return;
    const defaults = DEFAULT_GRADE_RULES.map((r) => ({ ...r }));
    const res = await updateSettings({ ...settings, gradeRules: defaults });
    if (res.ok) {
      setGradeError(null);
      notify('Default grading table restored.', 'success');
    }
  };

  const handleExportBackup = async () => {
    const payload = exportBackupPayload();
    const json = JSON.stringify(payload, null, 2);
    const dt = formatLocalDateTime(new Date());
    const filename = `${sanitizeFileName(`TestPro_Backup_${dt.dateLabel}`)}_${Date.now().toString().slice(-5)}.json`;
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const out = await downloadBlob(blob, filename);
    if (out.ok) {
      notify(`Backup download started: ${filename}`, 'success');
    } else {
      notify('File download blocked in WebView. Opening manual backup copy.', 'warning');
      openManualCopy('Copy Backup JSON', json);
    }
  };

  const handleCopyBackupJson = () => {
    const json = JSON.stringify(exportBackupPayload(), null, 2);
    openManualCopy('Export Backup JSON (Manual Copy)', json);
  };

  const processBackupText = (raw: string) => {
    const result = validateBackupJson(raw);
    if (!result.valid) {
      notify(result.errors[0] ?? 'Invalid backup file.', 'error');
      return;
    }
    setPendingRestore(result);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        processBackupText(reader.result);
      } else {
        notify('Could not read the selected backup file.', 'error');
      }
    };
    reader.onerror = () => notify('Failed to read backup file.', 'error');
    reader.readAsText(file);
  };

  const confirmRestore = async () => {
    if (!pendingRestore?.payload) return;
    const res = await restoreFromBackup(pendingRestore.payload);
    setPendingRestore(null);
    setShowPasteRestore(false);
    setPasteJson('');
    if (res.ok) {
      notify('Backup restored successfully.', 'success');
    } else {
      notify(res.error ?? 'Restore failed. Existing data preserved.', 'error');
    }
  };

  const handleLoadSample = async () => {
    const ok = await confirm({
      title: 'Load Sample Test Data?',
      message:
        'This adds a sample class "10th (Sample)" with 9 students (demonstrating tied 1st positions, PASS, FAIL, ABSENT, and NOT GIVEN), teacher "Ahmed Khan", and a sample Biology report. Your existing records are kept.',
      confirmLabel: 'Load Sample',
    });
    if (!ok) return;
    const res = await loadSampleData();
    if (res.ok && res.data) {
      notify('Sample class and report loaded.', 'success');
      navigate({ name: 'report-view', reportId: res.data });
    } else {
      notify(res.error ?? 'Could not load sample data.', 'error');
    }
  };

  const handleClearHistory = async () => {
    if (reports.length === 0) {
      notify('Report history is already empty.', 'info');
      return;
    }
    const ok = await confirm({
      title: 'Clear All Report History?',
      message: `Permanently delete all ${reports.length} saved report(s)? Classes, students, teachers, and subjects will remain saved.`,
      confirmLabel: 'Clear History',
      destructive: true,
    });
    if (!ok) return;
    const res = await clearAllReports();
    if (res.ok) notify('Report history cleared.', 'success');
    else notify(res.error ?? 'Failed to clear history.', 'error');
  };

  const handleClearAllData = async () => {
    const ok = await confirm({
      title: 'Clear All Application Data?',
      message:
        'This permanently deletes ALL saved classes, students, teachers, custom subjects, report history, active drafts, and resets settings to default. Export a backup first if you want to keep your records.',
      confirmLabel: 'Delete Everything',
      destructive: true,
      requireCheckboxLabel: 'I understand this will permanently erase all saved school data on this device.',
    });
    if (!ok) return;
    const res = await clearAllData();
    if (res.ok) {
      notify('All data cleared and defaults restored.', 'success');
    } else {
      notify(res.error ?? 'Failed to clear data.', 'error');
    }
  };

  const managementLinks: Array<{ label: string; meta: string; route: RouteName; icon: React.FC<{ className?: string }> }> = [
    { label: 'Class Management', meta: `${classes.length} saved`, route: 'classes', icon: GraduationCap },
    { label: 'Student Management', meta: `${students.length} students`, route: 'students', icon: Users },
    { label: 'Teacher Management', meta: `${teachers.length} teachers`, route: 'teachers', icon: UserCheck },
    { label: 'Subject Management', meta: `${subjects.length} subjects`, route: 'subjects', icon: BookOpen },
    { label: 'About & Diagnostics', meta: `v${APP_VERSION}`, route: 'about', icon: Info },
  ];

  return (
    <div className="space-y-5 animate-screen max-w-4xl">
      {/* 1. Theme Options */}
      <section className="tp-card p-4 sm:p-5">
        <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <Palette className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
          Theme &amp; Appearance
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3.5">
          {themes.map((t) => {
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => void setTheme(t.id)}
                className="tp-card-elevated p-3.5 text-left transition-all cursor-pointer flex items-center justify-between gap-2"
                style={
                  active
                    ? { borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }
                    : undefined
                }
              >
                <div>
                  <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                    {t.name}
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {t.desc}
                  </div>
                </div>
                <div className="flex items-center -space-x-1.5 shrink-0">
                  {t.swatch.map((hex, i) => (
                    <span
                      key={i}
                      className="w-5 h-5 rounded-full border border-white/25"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Marks & Report Preferences */}
      <section className="tp-card p-4 sm:p-5 space-y-4">
        <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <Sliders className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
          Marks &amp; Report Preferences
        </h2>

        <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          <label className="py-3 first:pt-0 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Allow Decimal Marks
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Enable fractional scores up to 2 decimals (e.g., 42.5, 87.25).
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.allowDecimalMarks}
              onChange={(e) =>
                void toggleSetting(
                  (s) => ({ ...s, allowDecimalMarks: e.target.checked }),
                  e.target.checked ? 'Decimal marks enabled.' : 'Whole-number marks only.'
                )
              }
              className="w-5 h-5 accent-blue-500 shrink-0"
            />
          </label>

          <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Include Test Time in Text Reports
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Display captured device time alongside test date and day.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.reportPreferences.includeTimeInText}
              onChange={(e) =>
                void toggleSetting(
                  (s) => ({
                    ...s,
                    reportPreferences: { ...s.reportPreferences, includeTimeInText: e.target.checked },
                  }),
                  'Text report time preference updated.'
                )
              }
              className="w-5 h-5 accent-blue-500 shrink-0"
            />
          </label>

          <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Extended Summary in Text Reports
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Include Pass %, Highest Marks, Lowest Marks, and Class Average in text reports.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.reportPreferences.includeExtendedSummaryInText}
              onChange={(e) =>
                void toggleSetting(
                  (s) => ({
                    ...s,
                    reportPreferences: {
                      ...s.reportPreferences,
                      includeExtendedSummaryInText: e.target.checked,
                    },
                  }),
                  'Text summary preference updated.'
                )
              }
              className="w-5 h-5 accent-blue-500 shrink-0"
            />
          </label>

          <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Show Grading Scale Note in Reports
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Append a compact grading key beneath the class summary.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.reportPreferences.showGradeScaleNote}
              onChange={(e) =>
                void toggleSetting(
                  (s) => ({
                    ...s,
                    reportPreferences: { ...s.reportPreferences, showGradeScaleNote: e.target.checked },
                  }),
                  'Grading scale note preference updated.'
                )
              }
              className="w-5 h-5 accent-blue-500 shrink-0"
            />
          </label>

          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Percentage Decimal Precision
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Trailing zeroes are always hidden (e.g., 95% stays 95%).
              </div>
            </div>
            <div className="inline-flex gap-1.5 shrink-0">
              {([1, 2] as const).map((dec) => (
                <button
                  key={dec}
                  type="button"
                  onClick={() =>
                    void toggleSetting(
                      (s) => ({
                        ...s,
                        reportPreferences: { ...s.reportPreferences, percentageDecimals: dec },
                      }),
                      `Percentage precision set to up to ${dec} decimal(s).`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer tabular-nums"
                  style={{
                    backgroundColor:
                      settings.reportPreferences.percentageDecimals === dec ? 'var(--accent)' : 'var(--bg-elevated)',
                    color:
                      settings.reportPreferences.percentageDecimals === dec
                        ? 'var(--accent-contrast)'
                        : 'var(--text-secondary)',
                    borderColor:
                      settings.reportPreferences.percentageDecimals === dec ? 'var(--accent)' : 'var(--border-strong)',
                  }}
                >
                  {dec} dec
                </button>
              ))}
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSaveGeneralPrefs}
          className="pt-3 border-t space-y-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                School Name
              </label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                maxLength={100}
                className="tp-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                School Location
              </label>
              <input
                type="text"
                value={schoolLocation}
                onChange={(e) => setSchoolLocation(e.target.value)}
                maxLength={80}
                className="tp-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Default Total Marks
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={defTotal}
                onChange={(e) => setDefTotal(e.target.value)}
                className="tp-input text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Default Passing Marks
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={defPassing}
                onChange={(e) => setDefPassing(e.target.value)}
                className="tp-input text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setSchoolName(DEFAULT_SCHOOL_NAME);
                setSchoolLocation(DEFAULT_SCHOOL_LOCATION);
                setDefTotal('100');
                setDefPassing('40');
              }}
              className="tp-btn tp-btn-ghost text-xs py-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Default Fields
            </button>
            <button type="submit" className="tp-btn tp-btn-primary text-xs px-5">
              <Check className="w-3.5 h-3.5" />
              Save Preferences
            </button>
          </div>
        </form>
      </section>

      {/* 3. Configurable Grading System */}
      <section className="tp-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Award className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
              Grading System Configuration
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Customize minimum percentage thresholds and grade labels. PASS/FAIL is always determined by each test&rsquo;s Passing Marks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleResetGrades()}
            className="tp-btn tp-btn-ghost text-xs py-1.5 px-2.5 min-h-[32px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>

        <div className="space-y-2">
          {gradeDraft.map((row, idx) => (
            <div key={row.id} className="flex items-center gap-2">
              <div className="w-28 sm:w-36">
                <input
                  type="text"
                  value={row.label}
                  maxLength={12}
                  aria-label={`Grade label ${idx + 1}`}
                  placeholder="Grade"
                  onChange={(e) => {
                    const val = e.target.value;
                    setGradeDraft((prev) => prev.map((g) => (g.id === row.id ? { ...g, label: val } : g)));
                    setGradeError(null);
                  }}
                  className="tp-input py-2 text-sm font-bold text-center"
                />
              </div>
              <div className="relative flex-1">
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={row.min}
                  aria-label={`Minimum percentage for ${row.label}`}
                  onChange={(e) => {
                    const val = e.target.value;
                    setGradeDraft((prev) => prev.map((g) => (g.id === row.id ? { ...g, min: val } : g)));
                    setGradeError(null);
                  }}
                  className="tp-input py-2 text-sm tabular-nums pr-14"
                />
                <span
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                >
                  % min
                </span>
              </div>
              <button
                type="button"
                disabled={gradeDraft.length <= 1}
                onClick={() => {
                  setGradeDraft((prev) => prev.filter((g) => g.id !== row.id));
                  setGradeError(null);
                }}
                className="p-2 rounded-lg hover:bg-[var(--status-fail-bg)] disabled:opacity-30 cursor-pointer"
                style={{ color: 'var(--status-fail)' }}
                aria-label={`Remove grade ${row.label}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        {gradeError && (
          <p className="text-xs font-semibold" style={{ color: 'var(--status-fail)' }}>
            {gradeError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() =>
              setGradeDraft((prev) => [
                ...prev,
                { id: generateId('grade'), label: 'G', min: '33' },
              ])
            }
            className="tp-btn tp-btn-secondary text-xs py-2"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Grade Band
          </button>
          <button type="button" onClick={() => void handleSaveGrades()} className="tp-btn tp-btn-primary text-xs px-5">
            <Check className="w-3.5 h-3.5" />
            Save Grade Table
          </button>
        </div>

        {/* Clean range preview */}
        <div className="text-[11px] flex flex-wrap gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          {[...settings.gradeRules]
            .sort((a, b) => b.minPercentage - a.minPercentage)
            .map((r, i, arr) => {
              const rangeLabel =
                i === 0
                  ? `${formatCleanNumber(r.minPercentage, 2)}–100%`
                  : i === arr.length - 1 && r.minPercentage === 0
                  ? `Below ${formatCleanNumber(arr[i - 1].minPercentage, 2)}%`
                  : `${formatCleanNumber(r.minPercentage, 2)}–${formatCleanNumber(arr[i - 1].minPercentage - 0.01, 2)}%`;
              return (
                <span
                  key={r.id}
                  className="px-2 py-0.5 rounded-md tabular-nums"
                  style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
                >
                  <strong>{r.label}</strong>: {rangeLabel}
                </span>
              );
            })}
        </div>
      </section>

      {/* 4. Quick Management Navigation */}
      <section className="tp-card p-4 sm:p-5">
        <h2 className="text-sm font-bold mb-3" style={{ color: 'var(--text-primary)' }}>
          School Records &amp; Information
        </h2>
        <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {managementLinks.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => navigate(item.route)}
                className="w-full py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    {item.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  <span>{item.meta}</span>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Backup & Restore */}
      <section className="tp-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Database className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Backup &amp; Restore
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Versioned offline JSON backup of all classes, students, teachers, subjects, reports, and settings.
            </p>
          </div>
          <span
            className="text-[11px] font-bold px-2.5 py-1 rounded-full"
            style={{ backgroundColor: 'var(--status-pass-bg)', color: 'var(--status-pass)' }}
          >
            {storageMode === 'indexeddb' ? 'IndexedDB Active' : 'localStorage Fallback'}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void handleExportBackup()} className="tp-btn tp-btn-primary text-xs">
            <Download className="w-4 h-4" />
            Export Backup (.json)
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="tp-btn tp-btn-secondary text-xs"
          >
            <Upload className="w-4 h-4" />
            Import Backup File
          </button>
          <button
            type="button"
            onClick={handleCopyBackupJson}
            className="tp-btn tp-btn-secondary text-xs"
          >
            View/Copy JSON
          </button>
          <button
            type="button"
            onClick={() => setShowPasteRestore((v) => !v)}
            className="tp-btn tp-btn-ghost text-xs"
          >
            {showPasteRestore ? 'Hide Paste Import' : 'Paste Backup JSON'}
          </button>
        </div>

        {showPasteRestore && (
          <div className="tp-card-elevated p-3 space-y-2.5">
            <textarea
              rows={4}
              value={pasteJson}
              onChange={(e) => setPasteJson(e.target.value)}
              placeholder="Paste full TestPro backup JSON here..."
              className="tp-input font-mono-report text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={!pasteJson.trim()}
                onClick={() => processBackupText(pasteJson)}
                className="tp-btn tp-btn-primary text-xs"
              >
                Validate &amp; Preview Restore
              </button>
            </div>
          </div>
        )}

        <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Want to test all 4 report formats immediately with example marks?
          </div>
          <button type="button" onClick={() => void handleLoadSample()} className="tp-btn tp-btn-secondary text-xs py-2">
            <FlaskConical className="w-3.5 h-3.5" />
            Load Sample Class (10th)
          </button>
        </div>
      </section>

      {/* 6. Destructive Data Clearing */}
      <section className="tp-card p-4 sm:p-5 space-y-3" style={{ borderColor: 'var(--status-fail-border)' }}>
        <h2 className="text-sm font-bold" style={{ color: 'var(--status-fail)' }}>
          Data Clearing
        </h2>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          These actions cannot be undone. Consider exporting a backup before clearing records.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => void handleClearHistory()}
            className="tp-btn tp-btn-secondary text-xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Report History ({reports.length})
          </button>
          <button
            type="button"
            onClick={() => void handleClearAllData()}
            className="tp-btn tp-btn-danger text-xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Data
          </button>
        </div>
      </section>

      {/* Validated Backup Restore Confirmation Modal */}
      {pendingRestore && pendingRestore.summary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="tp-card w-full max-w-md p-5 shadow-2xl animate-modal space-y-4">
            <div>
              <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                Confirm Backup Restore
              </h3>
              <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Backup validated successfully. Restoring will replace your current records with the following data (rolled back safely if any error occurs):
              </p>
            </div>

            <div className="tp-card-elevated p-3.5 text-xs space-y-1.5 tabular-nums">
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>School:</span>
                <strong style={{ color: 'var(--text-primary)' }}>{pendingRestore.summary.schoolName}</strong>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>Classes:</span>
                <strong>{pendingRestore.summary.classesCount}</strong>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>Students:</span>
                <strong>{pendingRestore.summary.studentsCount}</strong>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>Teachers:</span>
                <strong>{pendingRestore.summary.teachersCount}</strong>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>Subjects:</span>
                <strong>{pendingRestore.summary.subjectsCount}</strong>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>Saved Reports:</span>
                <strong>{pendingRestore.summary.reportsCount}</strong>
              </div>
            </div>

            {pendingRestore.warnings.length > 0 && (
              <div
                className="p-2.5 rounded-lg text-xs space-y-1"
                style={{ backgroundColor: 'var(--status-absent-bg)', color: 'var(--status-absent)' }}
              >
                {pendingRestore.warnings.map((w, i) => (
                  <div key={i}>&bull; {w}</div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="tp-btn tp-btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmRestore()}
                className="tp-btn tp-btn-primary text-xs"
              >
                Restore Backup Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
