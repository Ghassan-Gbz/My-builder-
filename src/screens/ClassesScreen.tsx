import React, { useMemo, useState } from 'react';
import { ClipboardPlus, Eraser, GraduationCap, Plus, Trash2, Users } from 'lucide-react';
import { CLASS_GRADES } from '../constants/defaults';
import { useApp } from '../context/AppContext';
import { formatClassLabel, formatOrdinal } from '../utils/format';

export const ClassesScreen: React.FC = () => {
  const {
    classes,
    students,
    reports,
    addClass,
    clearClassStudents,
    deleteClass,
    confirm,
    notify,
    navigate,
  } = useApp();

  const [selectedGrade, setSelectedGrade] = useState<number>(10);
  const [section, setSection] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const studentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of students) {
      map.set(s.classId, (map.get(s.classId) ?? 0) + 1);
    }
    return map;
  }, [students]);

  const reportCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of reports) {
      if (r.classId) map.set(r.classId, (map.get(r.classId) ?? 0) + 1);
    }
    return map;
  }, [reports]);

  const existingPlainGrades = useMemo(() => {
    const set = new Set<number>();
    for (const c of classes) {
      if (!c.section) set.add(c.gradeNumber);
    }
    return set;
  }, [classes]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const res = await addClass(selectedGrade, section);
    setSaving(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not create class.');
      return;
    }
    setSection('');
    notify(`Class ${formatClassLabel(res.data.gradeNumber, res.data.section)} created.`, 'success');
  };

  const handleClearStudents = async (classId: string, label: string, count: number) => {
    if (count === 0) {
      notify(`Class ${label} already has no students.`, 'info');
      return;
    }
    const ok = await confirm({
      title: `Clear Class ${label} Students?`,
      message: `This will remove all ${count} saved student${count === 1 ? '' : 's'} from Class ${label}. Previously generated reports in Report History will remain intact.`,
      confirmLabel: 'Clear Students',
      destructive: true,
    });
    if (!ok) return;
    const res = await clearClassStudents(classId);
    if (res.ok) {
      notify(`Cleared ${res.data} student(s) from Class ${label}.`, 'success');
    } else {
      notify(res.error ?? 'Failed to clear class students.', 'error');
    }
  };

  const handleDeleteClass = async (classId: string, label: string, count: number) => {
    const ok = await confirm({
      title: `Delete Class ${label}?`,
      message: `This permanently deletes Class ${label} and its ${count} saved student${count === 1 ? '' : 's'}. Saved test reports in Report History will not be deleted.`,
      confirmLabel: 'Delete Class',
      destructive: true,
    });
    if (!ok) return;
    const res = await deleteClass(classId);
    if (res.ok) {
      notify(`Class ${label} deleted.`, 'success');
    } else {
      notify(res.error ?? 'Failed to delete class.', 'error');
    }
  };

  return (
    <div className="space-y-5 animate-screen">
      {/* Create Class Panel */}
      <section className="tp-card p-4 sm:p-5">
        <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <Plus className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
          Create New Class (1st to 12th)
        </h2>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          Select a class grade and optionally add a section name (for example, A, B, or Science).
        </p>

        <form onSubmit={handleCreate} className="mt-4 space-y-4">
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-2">
            {CLASS_GRADES.map((g) => {
              const isSelected = selectedGrade === g;
              const alreadySaved = existingPlainGrades.has(g);
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setSelectedGrade(g);
                    setError(null);
                  }}
                  className="relative py-2.5 px-1 rounded-xl text-xs sm:text-sm font-bold tabular-nums border transition-all cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? 'var(--accent)' : 'var(--bg-elevated)',
                    color: isSelected ? 'var(--accent-contrast)' : 'var(--text-primary)',
                    borderColor: isSelected ? 'var(--accent)' : 'var(--border-strong)',
                  }}
                >
                  {formatOrdinal(g)}
                  {alreadySaved && !isSelected && (
                    <span
                      className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: 'var(--status-pass)' }}
                      title="Already saved"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Section (Optional)
              </label>
              <input
                type="text"
                value={section}
                onChange={(e) => {
                  setSection(e.target.value);
                  setError(null);
                }}
                placeholder="Leave blank for standard class, or enter A, B, Science..."
                maxLength={30}
                className="tp-input"
              />
            </div>
            <div className="sm:self-end">
              <button type="submit" disabled={saving} className="tp-btn tp-btn-primary w-full sm:w-auto px-5">
                <Plus className="w-4 h-4" />
                Save Class {formatClassLabel(selectedGrade, section)}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs font-semibold" style={{ color: 'var(--status-fail)' }}>
              {error}
            </p>
          )}
        </form>
      </section>

      {/* Saved Classes List */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Saved Classes ({classes.length})
          </h2>
          <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {students.length} total students
          </span>
        </div>

        {classes.length === 0 ? (
          <div className="tp-card p-8 text-center">
            <GraduationCap className="w-10 h-10 mx-auto mb-2.5" style={{ color: 'var(--text-muted)' }} />
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              No Classes Created Yet
            </h3>
            <p className="text-xs mt-1 max-w-xs mx-auto" style={{ color: 'var(--text-secondary)' }}>
              Choose a class from 1st to 12th above and tap Save Class to begin adding students.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {classes.map((cls) => {
              const label = formatClassLabel(cls.gradeNumber, cls.section);
              const sCount = studentCounts.get(cls.id) ?? 0;
              const rCount = reportCounts.get(cls.id) ?? 0;
              return (
                <div key={cls.id} className="tp-card p-4 flex flex-col gap-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center font-extrabold text-sm tabular-nums shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        {formatOrdinal(cls.gradeNumber)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                          Class {label}
                        </h3>
                        <p className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          {sCount} student{sCount === 1 ? '' : 's'} &middot; {rCount} report{rCount === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleClearStudents(cls.id, label, sCount)}
                        className="p-2 rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                        style={{ color: 'var(--text-secondary)' }}
                        title="Clear student list"
                        aria-label={`Clear students in Class ${label}`}
                      >
                        <Eraser className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClass(cls.id, label, sCount)}
                        className="p-2 rounded-lg hover:bg-[var(--status-fail-bg)] transition-colors cursor-pointer"
                        style={{ color: 'var(--status-fail)' }}
                        title="Delete class"
                        aria-label={`Delete Class ${label}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'students', classId: cls.id })}
                      className="tp-btn tp-btn-secondary text-xs py-2"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Manage Students
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'new-test', classId: cls.id })}
                      className="tp-btn tp-btn-primary text-xs py-2"
                    >
                      <ClipboardPlus className="w-3.5 h-3.5" />
                      Start Test
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
