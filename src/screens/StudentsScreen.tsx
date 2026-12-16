import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Eraser,
  GraduationCap,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatClassLabel } from '../utils/format';
import { parseBulkStudentNames } from '../utils/validation';

export const StudentsScreen: React.FC = () => {
  const {
    route,
    classes,
    students,
    addStudent,
    addStudentsBulk,
    updateStudent,
    deleteStudent,
    clearClassStudents,
    confirm,
    notify,
    navigate,
  } = useApp();

  const [selectedClassId, setSelectedClassId] = useState<string>(() => {
    if (route.classId && classes.some((c) => c.id === route.classId)) return route.classId;
    return classes[0]?.id ?? '';
  });

  useEffect(() => {
    if (route.classId && classes.some((c) => c.id === route.classId)) {
      setSelectedClassId(route.classId);
    } else if (selectedClassId && !classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(classes[0]?.id ?? '');
    } else if (!selectedClassId && classes.length > 0) {
      setSelectedClassId(classes[0].id);
    }
  }, [route.classId, classes, selectedClassId]);

  const [entryMode, setEntryMode] = useState<'single' | 'bulk'>('single');
  const [singleName, setSingleName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [search, setSearch] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const singleInputRef = useRef<HTMLInputElement | null>(null);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? null,
    [classes, selectedClassId]
  );

  const countsByClass = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of students) {
      map.set(s.classId, (map.get(s.classId) ?? 0) + 1);
    }
    return map;
  }, [students]);

  const classStudents = useMemo(() => {
    if (!selectedClassId) return [];
    return students.filter((s) => s.classId === selectedClassId);
  }, [students, selectedClassId]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    if (!q) return classStudents;
    return classStudents.filter((s) => s.name.toLocaleLowerCase().includes(q));
  }, [classStudents, search]);

  const bulkPreview = useMemo(() => {
    if (entryMode !== 'bulk' || !bulkText.trim()) return null;
    return parseBulkStudentNames(
      bulkText,
      classStudents.map((s) => s.name)
    );
  }, [entryMode, bulkText, classStudents]);

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId) return;
    setFormError(null);
    const res = await addStudent(selectedClassId, singleName);
    if (!res.ok) {
      setFormError(res.error ?? 'Could not add student.');
      return;
    }
    setSingleName('');
    notify(`Added "${res.data?.name}".`, 'success');
    singleInputRef.current?.focus();
  };

  const handleAddBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId) return;
    setFormError(null);
    const res = await addStudentsBulk(selectedClassId, bulkText);
    if (!res.ok || !res.data) {
      setFormError(res.error ?? 'Could not add students.');
      return;
    }
    const { added, duplicates, invalid } = res.data;
    setBulkText('');
    const extra: string[] = [];
    if (duplicates.length > 0) extra.push(`${duplicates.length} duplicate(s) skipped`);
    if (invalid.length > 0) extra.push(`${invalid.length} invalid skipped`);
    notify(
      `Added ${added} student${added === 1 ? '' : 's'}${extra.length ? ` (${extra.join(', ')})` : ''}.`,
      'success'
    );
  };

  const startEdit = (id: string, name: string) => {
    setEditingId(id);
    setEditingName(name);
    setEditError(null);
  };

  const saveEdit = async (id: string) => {
    setEditError(null);
    const res = await updateStudent(id, editingName);
    if (!res.ok) {
      setEditError(res.error ?? 'Could not update name.');
      return;
    }
    setEditingId(null);
    notify('Student name updated.', 'success');
  };

  const handleDelete = async (id: string, name: string) => {
    const ok = await confirm({
      title: 'Remove Student?',
      message: `Remove "${name}" from ${activeClass ? `Class ${formatClassLabel(activeClass.gradeNumber, activeClass.section)}` : 'this class'}? Past saved test reports will not be altered.`,
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok) return;
    const res = await deleteStudent(id);
    if (res.ok) notify(`Removed "${name}".`, 'success');
    else notify(res.error ?? 'Failed to remove student.', 'error');
  };

  const handleClearClass = async () => {
    if (!activeClass || classStudents.length === 0) return;
    const label = formatClassLabel(activeClass.gradeNumber, activeClass.section);
    const ok = await confirm({
      title: `Clear All Students in Class ${label}?`,
      message: `This removes all ${classStudents.length} student${classStudents.length === 1 ? '' : 's'} from Class ${label}. Saved reports in Report History remain untouched.`,
      confirmLabel: 'Clear Class List',
      destructive: true,
    });
    if (!ok) return;
    const res = await clearClassStudents(activeClass.id);
    if (res.ok) notify(`Cleared ${res.data} student(s) from Class ${label}.`, 'success');
    else notify(res.error ?? 'Failed to clear students.', 'error');
  };

  if (classes.length === 0) {
    return (
      <div className="tp-card p-8 text-center animate-screen">
        <GraduationCap className="w-11 h-11 mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
          Create a Class First
        </h2>
        <p className="text-xs sm:text-sm max-w-sm mx-auto mt-1.5" style={{ color: 'var(--text-secondary)' }}>
          Student lists are organized separately for each class (1st to 12th). Create at least one class to start adding students.
        </p>
        <button
          type="button"
          onClick={() => navigate('classes')}
          className="tp-btn tp-btn-primary mt-5"
        >
          <GraduationCap className="w-4 h-4" />
          Go to Saved Classes
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-screen">
      {/* Class Selector Strip */}
      <section className="tp-card p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Select Class
          </label>
          <button
            type="button"
            onClick={() => navigate('classes')}
            className="text-xs font-semibold hover:underline cursor-pointer"
            style={{ color: 'var(--accent-text)' }}
          >
            + Manage Classes
          </button>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {classes.map((cls) => {
            const label = formatClassLabel(cls.gradeNumber, cls.section);
            const active = cls.id === selectedClassId;
            const count = countsByClass.get(cls.id) ?? 0;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => {
                  setSelectedClassId(cls.id);
                  setEditingId(null);
                  setFormError(null);
                }}
                className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border whitespace-nowrap transition-all cursor-pointer tabular-nums"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-elevated)',
                  color: active ? 'var(--accent-contrast)' : 'var(--text-primary)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-strong)',
                }}
              >
                {label} <span className="opacity-75 font-medium ml-1">({count})</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Add Student / Bulk Paste Card */}
      <section className="tp-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-3.5">
          <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            Add Students &mdash; Class {activeClass ? formatClassLabel(activeClass.gradeNumber, activeClass.section) : ''}
          </h2>
          <div
            className="inline-flex rounded-xl p-1 border"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => {
                setEntryMode('single');
                setFormError(null);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              style={
                entryMode === 'single'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <UserPlus className="w-3.5 h-3.5" />
              Single
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryMode('bulk');
                setFormError(null);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              style={
                entryMode === 'bulk'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Paste Multiple
            </button>
          </div>
        </div>

        {entryMode === 'single' ? (
          <form onSubmit={handleAddSingle} className="flex flex-col sm:flex-row gap-2.5">
            <input
              ref={singleInputRef}
              type="text"
              value={singleName}
              onChange={(e) => {
                setSingleName(e.target.value);
                setFormError(null);
              }}
              placeholder="Enter student full name (e.g., Ali Khan, M. Usman, عائشہ)..."
              maxLength={100}
              className="tp-input flex-1"
              enterKeyHint="done"
            />
            <button type="submit" className="tp-btn tp-btn-primary sm:w-auto px-5">
              <UserPlus className="w-4 h-4" />
              Add Student
            </button>
          </form>
        ) : (
          <form onSubmit={handleAddBulk} className="space-y-3">
            <textarea
              value={bulkText}
              onChange={(e) => {
                setBulkText(e.target.value);
                setFormError(null);
              }}
              rows={5}
              placeholder={'Paste student names, one per line:\nAli Khan\nAhmed Raza\nSara Bibi\nHamza Tariq'}
              className="tp-input resize-y min-h-[120px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {bulkPreview ? (
                  <span>
                    <strong style={{ color: 'var(--status-pass)' }}>{bulkPreview.toAdd.length} new</strong>
                    {bulkPreview.duplicates.length > 0 && (
                      <span className="ml-2" style={{ color: 'var(--status-absent)' }}>
                        &middot; {bulkPreview.duplicates.length} duplicate(s) skipped
                      </span>
                    )}
                    {bulkPreview.invalid.length > 0 && (
                      <span className="ml-2" style={{ color: 'var(--status-fail)' }}>
                        &middot; {bulkPreview.invalid.length} invalid
                      </span>
                    )}
                  </span>
                ) : (
                  'One name per line. Numbered lists like "1. Ali Khan" are cleaned automatically.'
                )}
              </div>
              <button
                type="submit"
                disabled={!bulkText.trim()}
                className="tp-btn tp-btn-primary w-full sm:w-auto"
              >
                <ClipboardPaste className="w-4 h-4" />
                Add {bulkPreview && bulkPreview.toAdd.length > 0 ? `${bulkPreview.toAdd.length} ` : ''}Students
              </button>
            </div>
          </form>
        )}

        {formError && (
          <p className="text-xs font-semibold mt-2.5" style={{ color: 'var(--status-fail)' }}>
            {formError}
          </p>
        )}
      </section>

      {/* Student Roster & Search */}
      <section className="tp-card p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5">
          <div>
            <h3 className="text-sm font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              Saved Students ({classStudents.length})
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Automatically loaded whenever you start a test for Class{' '}
              {activeClass ? formatClassLabel(activeClass.gradeNumber, activeClass.section) : ''}.
            </p>
          </div>
          {classStudents.length > 0 && (
            <button
              type="button"
              onClick={handleClearClass}
              className="tp-btn tp-btn-danger text-xs py-2 self-start sm:self-auto"
            >
              <Eraser className="w-3.5 h-3.5" />
              Clear List
            </button>
          )}
        </div>

        {classStudents.length > 0 && (
          <div className="relative mb-3.5">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search students in this class..."
              className="tp-input pl-9 pr-9"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-[var(--bg-hover)]"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {classStudents.length === 0 ? (
          <div className="py-8 text-center">
            <Users className="w-9 h-9 mx-auto mb-2" style={{ color: 'var(--text-muted)' }} />
            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              No students in this class yet
            </p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              Add one student at a time or switch to &ldquo;Paste Multiple&rdquo; for fast entry.
            </p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="py-6 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
            No students matching &ldquo;{search}&rdquo;.
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {filteredStudents.map((student, idx) => {
              const isEditing = editingId === student.id;
              return (
                <div key={student.id} className="py-2.5 first:pt-1 last:pb-1">
                  {isEditing ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => {
                            setEditingName(e.target.value);
                            setEditError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void saveEdit(student.id);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          autoFocus
                          maxLength={100}
                          className="tp-input flex-1 py-2 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => void saveEdit(student.id)}
                          className="tp-btn tp-btn-primary p-2.5"
                          aria-label="Save student name"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="tp-btn tp-btn-secondary p-2.5"
                          aria-label="Cancel edit"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      {editError && (
                        <p className="text-xs font-semibold" style={{ color: 'var(--status-fail)' }}>
                          {editError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-7 text-xs font-bold tabular-nums text-right shrink-0"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {idx + 1}.
                        </span>
                        <span className="text-sm font-medium break-words" style={{ color: 'var(--text-primary)' }}>
                          {student.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(student.id, student.name)}
                          className="p-2 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
                          style={{ color: 'var(--text-secondary)' }}
                          aria-label={`Edit ${student.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(student.id, student.name)}
                          className="p-2 rounded-lg hover:bg-[var(--status-fail-bg)] cursor-pointer"
                          style={{ color: 'var(--status-fail)' }}
                          aria-label={`Remove ${student.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
