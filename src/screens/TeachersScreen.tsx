import React, { useState } from 'react';
import { Check, CheckCircle2, Pencil, Plus, Trash2, UserCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatVerifiedBy } from '../utils/format';

export const TeachersScreen: React.FC = () => {
  const {
    teachers,
    settings,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    selectDefaultTeacher,
    confirm,
    notify,
  } = useApp();

  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await addTeacher(name, teachers.length === 0);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not add teacher.');
      return;
    }
    setName('');
    notify(`Saved "${res.data.name}".`, 'success');
  };

  const handleSaveEdit = async (id: string) => {
    setEditError(null);
    const res = await updateTeacher(id, editingName);
    if (!res.ok) {
      setEditError(res.error ?? 'Could not update teacher.');
      return;
    }
    setEditingId(null);
    notify('Teacher name updated.', 'success');
  };

  const handleDelete = async (id: string, teacherName: string) => {
    const ok = await confirm({
      title: 'Remove Teacher?',
      message: `Remove "${teacherName}" from saved teachers? Previously generated test reports will retain their teacher name.`,
      confirmLabel: 'Remove Teacher',
      destructive: true,
    });
    if (!ok) return;
    const res = await deleteTeacher(id);
    if (res.ok) notify(`Removed "${teacherName}".`, 'success');
    else notify(res.error ?? 'Failed to remove teacher.', 'error');
  };

  const handleSelectDefault = async (id: string, teacherName: string) => {
    await selectDefaultTeacher(id);
    notify(`"${teacherName}" selected as default teacher for new reports.`, 'success');
  };

  return (
    <div className="space-y-4 animate-screen">
      <section className="tp-card p-4 sm:p-5">
        <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <Plus className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
          Add Teacher
        </h2>
        <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          In shared reports, &ldquo;Sir&rdquo; is added automatically unless the name already starts with &ldquo;Sir&rdquo;.
        </p>

        <form onSubmit={handleAdd} className="mt-3.5 space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="Enter teacher name (e.g., Ahmed Khan or Sir Ahmed)..."
              maxLength={100}
              className="tp-input flex-1"
            />
            <button type="submit" className="tp-btn tp-btn-primary sm:w-auto px-5">
              <Plus className="w-4 h-4" />
              Save Teacher
            </button>
          </div>

          {name.trim() && (
            <div className="text-xs px-3 py-2 rounded-lg" style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
              Report heading preview:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{formatVerifiedBy(name)}</strong>
            </div>
          )}

          {error && (
            <p className="text-xs font-semibold" style={{ color: 'var(--status-fail)' }}>
              {error}
            </p>
          )}
        </form>
      </section>

      <section className="tp-card p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
            Saved Teachers ({teachers.length})
          </h3>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Tap &ldquo;Select&rdquo; to auto-fill new tests
          </span>
        </div>

        {teachers.length === 0 ? (
          <div className="py-8 text-center">
            <UserCheck className="w-10 h-10 mx-auto mb-2" style={{ color: 'var(--text-muted)' }} />
            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              No Teachers Saved Yet
            </p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              Add your teacher names above for quick selection when creating test reports.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {teachers.map((teacher) => {
              const isSelected = settings.selectedTeacherId === teacher.id;
              const isEditing = editingId === teacher.id;
              return (
                <div
                  key={teacher.id}
                  className="tp-card-elevated p-3.5 transition-colors"
                  style={
                    isSelected
                      ? { borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }
                      : undefined
                  }
                >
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
                              void handleSaveEdit(teacher.id);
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
                          onClick={() => void handleSaveEdit(teacher.id)}
                          className="tp-btn tp-btn-primary p-2.5"
                          aria-label="Save teacher name"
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
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold break-words" style={{ color: 'var(--text-primary)' }}>
                            {teacher.name}
                          </span>
                          {isSelected && (
                            <span
                              className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Default
                            </span>
                          )}
                        </div>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          {formatVerifiedBy(teacher.name)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isSelected && (
                          <button
                            type="button"
                            onClick={() => void handleSelectDefault(teacher.id, teacher.name)}
                            className="tp-btn tp-btn-secondary text-xs py-1.5 px-3 min-h-[34px]"
                          >
                            Select
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(teacher.id);
                            setEditingName(teacher.name);
                            setEditError(null);
                          }}
                          className="p-2 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
                          style={{ color: 'var(--text-secondary)' }}
                          aria-label={`Edit ${teacher.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(teacher.id, teacher.name)}
                          className="p-2 rounded-lg hover:bg-[var(--status-fail-bg)] cursor-pointer"
                          style={{ color: 'var(--status-fail)' }}
                          aria-label={`Remove ${teacher.name}`}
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
