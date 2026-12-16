import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Calendar, Clock, Plus, Users } from 'lucide-react';
import { CLASS_GRADES } from '../constants/defaults';
import { useApp } from '../context/AppContext';
import type { ActiveDraft } from '../types';
import {
  formatClassLabel,
  formatLocalDateTime,
  formatOrdinal,
  formatTeacherName,
  generateId,
} from '../utils/format';
import { type TestConfigErrors, validateTestConfig } from '../utils/validation';

export const TestSetupScreen: React.FC = () => {
  const {
    route,
    classes,
    students,
    teachers,
    subjects,
    settings,
    activeDraft,
    addClass,
    addTeacher,
    addSubject,
    selectDefaultTeacher,
    setDraft,
    confirm,
    notify,
    navigate,
  } = useApp();

  const [classId, setClassId] = useState<string>(() => {
    if (route.classId && classes.some((c) => c.id === route.classId)) return route.classId;
    return classes[0]?.id ?? '';
  });

  const [teacherId, setTeacherId] = useState<string>(() => {
    if (settings.selectedTeacherId && teachers.some((t) => t.id === settings.selectedTeacherId)) {
      return settings.selectedTeacherId;
    }
    return teachers[0]?.id ?? '';
  });

  const [subjectName, setSubjectName] = useState('');
  const [saveCustomSubject, setSaveCustomSubject] = useState(true);
  const [testTitle, setTestTitle] = useState('');
  const [totalMarksRaw, setTotalMarksRaw] = useState(String(settings.defaultTotalMarks));
  const [passingMarksRaw, setPassingMarksRaw] = useState(String(settings.defaultPassingMarks));
  const [errors, setErrors] = useState<TestConfigErrors>({});

  // Quick inline creation drawers so teachers never have to abandon test setup
  const [showQuickClass, setShowQuickClass] = useState(false);
  const [quickGrade, setQuickGrade] = useState(10);
  const [quickSection, setQuickSection] = useState('');

  const [showQuickTeacher, setShowQuickTeacher] = useState(false);
  const [quickTeacherName, setQuickTeacherName] = useState('');

  // Auto-captured local device date, time, and day of week
  const [nowInfo, setNowInfo] = useState(() => formatLocalDateTime(new Date()));
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowInfo(formatLocalDateTime(new Date()));
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  // Keep selections valid if route passes classId or first item gets created
  useEffect(() => {
    if (route.classId && classes.some((c) => c.id === route.classId)) {
      setClassId(route.classId);
    }
  }, [route.classId, classes]);

  const selectedClass = useMemo(() => classes.find((c) => c.id === classId) ?? null, [classes, classId]);
  const selectedTeacher = useMemo(() => teachers.find((t) => t.id === teacherId) ?? null, [teachers, teacherId]);
  const classStudentCount = useMemo(
    () => (classId ? students.filter((s) => s.classId === classId).length : 0),
    [students, classId]
  );

  const handleQuickAddClass = async () => {
    const res = await addClass(quickGrade, quickSection);
    if (!res.ok || !res.data) {
      notify(res.error ?? 'Could not create class.', 'error');
      return;
    }
    setClassId(res.data.id);
    setQuickSection('');
    setShowQuickClass(false);
    setErrors((e) => ({ ...e, classId: undefined }));
    notify(`Class ${formatClassLabel(res.data.gradeNumber, res.data.section)} added & selected.`, 'success');
  };

  const handleQuickAddTeacher = async () => {
    const res = await addTeacher(quickTeacherName, true);
    if (!res.ok || !res.data) {
      notify(res.error ?? 'Could not add teacher.', 'error');
      return;
    }
    setTeacherId(res.data.id);
    setQuickTeacherName('');
    setShowQuickTeacher(false);
    setErrors((e) => ({ ...e, teacher: undefined }));
    notify(`${formatTeacherName(res.data.name)} saved & selected.`, 'success');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validation = validateTestConfig({
      classId,
      teacherId,
      teacherName: selectedTeacher?.name ?? '',
      subjectName,
      totalMarksRaw,
      passingMarksRaw,
      allowDecimalMarks: settings.allowDecimalMarks,
    });

    if (!validation.valid || !selectedClass || !selectedTeacher) {
      setErrors(validation.errors);
      notify('Please fix the highlighted fields.', 'warning');
      return;
    }

    // Warn before replacing an existing in-progress draft
    if (activeDraft) {
      const ok = await confirm({
        title: 'Replace Unsaved Draft?',
        message: `You have an unsaved test draft for Class ${activeDraft.classLabel} — ${activeDraft.subjectName}. Starting a new test will replace that draft. Already saved reports in History are never overwritten.`,
        confirmLabel: 'Start New Test',
        destructive: false,
      });
      if (!ok) return;
    }

    // Remember selected teacher for future reports
    if (settings.selectedTeacherId !== selectedTeacher.id) {
      await selectDefaultTeacher(selectedTeacher.id);
    }

    const subjectExists = subjects.some(
      (s) => s.name.trim().toLocaleLowerCase() === validation.subjectName.toLocaleLowerCase()
    );
    if (!subjectExists && saveCustomSubject) {
      await addSubject(validation.subjectName);
    }

    const dt = formatLocalDateTime(new Date());
    const classStudents = students.filter((s) => s.classId === selectedClass.id);

    const draft: ActiveDraft = {
      id: generateId('draft'),
      editingReportId: null,
      classId: selectedClass.id,
      classGrade: selectedClass.gradeNumber,
      classSection: selectedClass.section,
      classLabel: formatClassLabel(selectedClass.gradeNumber, selectedClass.section),
      teacherId: selectedTeacher.id,
      teacherName: selectedTeacher.name,
      subjectName: validation.subjectName,
      testTitle: testTitle.trim(),
      totalMarks: validation.totalMarks,
      passingMarks: validation.passingMarks,
      createdAt: dt.iso,
      dateLabel: dt.dateLabel,
      timeLabel: dt.timeLabel,
      dayLabel: dt.dayLabel,
      updatedAt: dt.iso,
      rows: classStudents.map((stu) => ({
        studentId: stu.id,
        studentName: stu.name,
        status: 'GIVEN',
        rawMarks: '',
      })),
    };

    await setDraft(draft, true);
    navigate('marks-entry');
  };

  return (
    <div className="space-y-4 animate-screen max-w-3xl">
      {activeDraft && (
        <div
          className="tp-card p-3.5 flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--status-absent-border)', backgroundColor: 'var(--status-absent-bg)' }}
        >
          <div className="text-xs min-w-0">
            <span className="font-bold" style={{ color: 'var(--status-absent)' }}>
              Active Draft:
            </span>{' '}
            <span style={{ color: 'var(--text-primary)' }}>
              Class {activeDraft.classLabel} &middot; {activeDraft.subjectName}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('marks-entry')}
            className="tp-btn tp-btn-secondary text-xs py-1.5 px-3 min-h-[34px] shrink-0"
          >
            Resume Draft
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="tp-card p-4 sm:p-6 space-y-5" noValidate>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Test Configuration
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Configure class, teacher, subject, and marks rules before entering scores.
            </p>
          </div>
          <div
            className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-xl border tabular-nums"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
            <span>
              {nowInfo.dayLabel}, {nowInfo.dateLabel}
            </span>
            <Clock className="w-3.5 h-3.5 ml-1" style={{ color: 'var(--accent-text)' }} />
            <span>{nowInfo.timeLabel}</span>
          </div>
        </div>

        {/* 1. Class Selection */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="test-class" className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              1. Class *
            </label>
            <button
              type="button"
              onClick={() => setShowQuickClass((v) => !v)}
              className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:underline"
              style={{ color: 'var(--accent-text)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              {showQuickClass ? 'Close' : 'New Class'}
            </button>
          </div>

          <select
            id="test-class"
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              setErrors((prev) => ({ ...prev, classId: undefined }));
            }}
            className="tp-input"
          >
            <option value="">-- Select a saved class --</option>
            {classes.map((cls) => {
              const count = students.filter((s) => s.classId === cls.id).length;
              return (
                <option key={cls.id} value={cls.id}>
                  Class {formatClassLabel(cls.gradeNumber, cls.section)} ({count} student{count === 1 ? '' : 's'})
                </option>
              );
            })}
          </select>

          {selectedClass && (
            <div className="flex items-center justify-between gap-2 mt-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Users className="w-3.5 h-3.5" />
                {classStudentCount > 0
                  ? `${classStudentCount} saved student${classStudentCount === 1 ? '' : 's'} will be loaded automatically.`
                  : 'No saved students yet — you can add students directly on the next screen.'}
              </span>
              <button
                type="button"
                onClick={() => navigate({ name: 'students', classId: selectedClass.id })}
                className="font-semibold hover:underline shrink-0 cursor-pointer"
                style={{ color: 'var(--accent-text)' }}
              >
                Edit list
              </button>
            </div>
          )}

          {errors.classId && (
            <p className="text-xs font-semibold mt-1" style={{ color: 'var(--status-fail)' }}>
              {errors.classId}
            </p>
          )}

          {showQuickClass && (
            <div className="tp-card-elevated p-3 mt-2.5 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={quickGrade}
                  onChange={(e) => setQuickGrade(Number(e.target.value))}
                  className="tp-input py-2 text-sm"
                  aria-label="Quick add class grade"
                >
                  {CLASS_GRADES.map((g) => (
                    <option key={g} value={g}>
                      {formatOrdinal(g)}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={quickSection}
                  onChange={(e) => setQuickSection(e.target.value)}
                  placeholder="Section (optional)"
                  maxLength={30}
                  className="tp-input py-2 text-sm"
                />
                <button type="button" onClick={() => void handleQuickAddClass()} className="tp-btn tp-btn-primary text-xs py-2">
                  Save &amp; Select
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 2. Teacher Selection */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="test-teacher" className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              2. Teacher *
            </label>
            <button
              type="button"
              onClick={() => setShowQuickTeacher((v) => !v)}
              className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:underline"
              style={{ color: 'var(--accent-text)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              {showQuickTeacher ? 'Close' : 'Add Teacher'}
            </button>
          </div>

          <select
            id="test-teacher"
            value={teacherId}
            onChange={(e) => {
              setTeacherId(e.target.value);
              setErrors((prev) => ({ ...prev, teacher: undefined }));
            }}
            className="tp-input"
          >
            <option value="">-- Select teacher --</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {formatTeacherName(t.name)}
              </option>
            ))}
          </select>

          {selectedTeacher && (
            <p className="text-xs mt-1.5" style={{ color: 'var(--text-secondary)' }}>
              Report heading: <strong style={{ color: 'var(--text-primary)' }}>Verified By: {formatTeacherName(selectedTeacher.name)}</strong>
            </p>
          )}

          {errors.teacher && (
            <p className="text-xs font-semibold mt-1" style={{ color: 'var(--status-fail)' }}>
              {errors.teacher}
            </p>
          )}

          {showQuickTeacher && (
            <div className="tp-card-elevated p-3 mt-2.5 flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={quickTeacherName}
                onChange={(e) => setQuickTeacherName(e.target.value)}
                placeholder="Teacher name (e.g., Ahmed Khan)"
                maxLength={100}
                className="tp-input py-2 text-sm flex-1"
              />
              <button type="button" onClick={() => void handleQuickAddTeacher()} className="tp-btn tp-btn-primary text-xs py-2">
                Save &amp; Select
              </button>
            </div>
          )}
        </div>

        {/* 3. Subject or Test Name */}
        <div>
          <label htmlFor="test-subject" className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            3. Subject or Test Name *
          </label>
          <input
            id="test-subject"
            type="text"
            value={subjectName}
            onChange={(e) => {
              setSubjectName(e.target.value);
              setErrors((prev) => ({ ...prev, subject: undefined }));
            }}
            placeholder="Select below or type a subject (e.g., Biology, Mathematics)..."
            maxLength={100}
            className="tp-input"
          />
          {errors.subject && (
            <p className="text-xs font-semibold mt-1" style={{ color: 'var(--status-fail)' }}>
              {errors.subject}
            </p>
          )}

          {subjectName.trim() &&
            !subjects.some(
              (s) => s.name.trim().toLocaleLowerCase() === subjectName.trim().toLocaleLowerCase()
            ) && (
              <label
                className="mt-2 inline-flex items-center gap-2 text-xs cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <input
                  type="checkbox"
                  checked={saveCustomSubject}
                  onChange={(e) => setSaveCustomSubject(e.target.checked)}
                  className="w-4 h-4 accent-blue-500"
                />
                Save &ldquo;{subjectName.trim()}&rdquo; as a custom subject for future tests
              </label>
            )}

          {/* Quick-select subject chips */}
          <div className="flex flex-wrap gap-1.5 mt-2.5 max-h-28 overflow-y-auto pr-1">
            {subjects.map((s) => {
              const active = subjectName.trim().toLocaleLowerCase() === s.name.toLocaleLowerCase();
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSubjectName(s.name);
                    setErrors((prev) => ({ ...prev, subject: undefined }));
                  }}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-elevated)',
                    color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                >
                  {s.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Test Title (to distinguish multiple tests for same class/subject) */}
        <div>
          <label htmlFor="test-title" className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Test Title / Label (Optional)
          </label>
          <input
            id="test-title"
            type="text"
            value={testTitle}
            onChange={(e) => setTestTitle(e.target.value)}
            placeholder="e.g., Chapter 3 Test, Monthly Assessment, Mid-Term Exam..."
            maxLength={100}
            className="tp-input"
          />
        </div>

        {/* 4 & 5. Total & Passing Marks */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="test-total" className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              4. Total Marks *
            </label>
            <input
              id="test-total"
              type="number"
              inputMode={settings.allowDecimalMarks ? 'decimal' : 'numeric'}
              step={settings.allowDecimalMarks ? 'any' : '1'}
              min="1"
              max="10000"
              value={totalMarksRaw}
              onChange={(e) => {
                setTotalMarksRaw(e.target.value);
                setErrors((prev) => ({ ...prev, totalMarks: undefined, passingMarks: undefined }));
              }}
              className="tp-input tabular-nums text-base font-bold"
            />
            {errors.totalMarks && (
              <p className="text-xs font-semibold mt-1" style={{ color: 'var(--status-fail)' }}>
                {errors.totalMarks}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="test-passing" className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              5. Passing Marks *
            </label>
            <input
              id="test-passing"
              type="number"
              inputMode={settings.allowDecimalMarks ? 'decimal' : 'numeric'}
              step={settings.allowDecimalMarks ? 'any' : '1'}
              min="0"
              max="10000"
              value={passingMarksRaw}
              onChange={(e) => {
                setPassingMarksRaw(e.target.value);
                setErrors((prev) => ({ ...prev, passingMarks: undefined }));
              }}
              className="tp-input tabular-nums text-base font-bold"
            />
            {errors.passingMarks && (
              <p className="text-xs font-semibold mt-1" style={{ color: 'var(--status-fail)' }}>
                {errors.passingMarks}
              </p>
            )}
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Decimal marks: <strong style={{ color: 'var(--text-secondary)' }}>{settings.allowDecimalMarks ? 'Enabled' : 'Disabled'}</strong> (changeable in Settings)
          </p>
          <button type="submit" className="tp-btn tp-btn-primary px-6 py-3 text-sm w-full sm:w-auto">
            Proceed to Marks Entry
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
