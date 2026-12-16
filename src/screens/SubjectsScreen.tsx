import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Pencil, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const SubjectsScreen: React.FC = () => {
  const {
    subjects,
    addSubject,
    updateSubject,
    deleteSubject,
    restoreBuiltInSubjects,
    confirm,
    notify,
  } = useApp();

  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'custom' | 'builtin'>('all');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const customCount = useMemo(() => subjects.filter((s) => !s.isBuiltIn).length, [subjects]);
  const builtInCount = subjects.length - customCount;

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return subjects.filter((s) => {
      if (filter === 'custom' && s.isBuiltIn) return false;
      if (filter === 'builtin' && !s.isBuiltIn) return false;
      if (q && !s.name.toLocaleLowerCase().includes(q)) return false;
      return true;
    });
  }, [subjects, filter, search]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await addSubject(newName);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not add subject.');
      return;
    }
    setNewName('');
    notify(`Custom subject "${res.data.name}" saved.`, 'success');
  };

  const handleSaveEdit = async (id: string) => {
    setEditError(null);
    const res = await updateSubject(id, editingName);
    if (!res.ok) {
      setEditError(res.error ?? 'Could not update subject.');
      return;
    }
    setEditingId(null);
    notify('Subject updated.', 'success');
  };

  const handleDelete = async (id: string, name: string) => {
    const ok = await confirm({
      title: 'Delete Custom Subject?',
      message: `Delete "${name}" from your saved subjects? Existing test reports in Report History are not affected.`,
      confirmLabel: 'Delete Subject',
      destructive: true,
    });
    if (!ok) return;
    const res = await deleteSubject(id);
    if (res.ok) notify(`Deleted "${name}".`, 'success');
    else notify(res.error ?? 'Could not delete subject.', 'error');
  };

  const handleRestore = async () => {
    const res = await restoreBuiltInSubjects();
    if (!res.ok) {
      notify(res.error ?? 'Could not restore built-in subjects.', 'error');
      return;
    }
    if (res.data === 0) {
      notify('All default built-in subjects are already present.', 'info');
    } else {
      notify(`Restored ${res.data} built-in subject(s).`, 'success');
    }
  };

  return (
    <div className="space-y-4 animate-screen">
      {/* Add Custom Subject */}
      <section className="tp-card p-4 sm:p-5">
        <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <Plus className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
          Add Custom Subject
        </h2>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          Supports spaces and punctuation (e.g., Biology - Practical, English (A), General Knowledge).
        </p>
        <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2.5 mt-3.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              setError(null);
            }}
            placeholder="Enter custom subject name..."
            maxLength={100}
            className="tp-input flex-1"
          />
          <button type="submit" className="tp-btn tp-btn-primary sm:w-auto px-5">
            <Plus className="w-4 h-4" />
            Save Subject
          </button>
        </form>
        {error && (
          <p className="text-xs font-semibold mt-2" style={{ color: 'var(--status-fail)' }}>
            {error}
          </p>
        )}
      </section>

      {/* Subject List */}
      <section className="tp-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'all' as const, label: `All (${subjects.length})` },
              { id: 'builtin' as const, label: `Built-in (${builtInCount})` },
              { id: 'custom' as const, label: `Custom (${customCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums"
                style={{
                  backgroundColor: filter === tab.id ? 'var(--accent)' : 'var(--bg-elevated)',
                  color: filter === tab.id ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  borderColor: filter === tab.id ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void handleRestore()}
            className="tp-btn tp-btn-ghost text-xs py-1.5 px-2.5 min-h-[32px]"
            title="Restore any missing built-in subjects"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore Defaults
          </button>
        </div>

        <div className="relative mb-3.5">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subjects..."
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

        {filtered.length === 0 ? (
          <div className="py-8 text-center">
            <BookOpen className="w-9 h-9 mx-auto mb-2" style={{ color: 'var(--text-muted)' }} />
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {filter === 'custom' && customCount === 0
                ? 'No custom subjects added yet. Use the form above to add one.'
                : 'No subjects match your filter.'}
            </p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {filtered.map((subj) => {
              const isEditing = editingId === subj.id;
              return (
                <div key={subj.id} className="py-2.5 first:pt-1 last:pb-1">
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
                              void handleSaveEdit(subj.id);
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
                          onClick={() => void handleSaveEdit(subj.id)}
                          className="tp-btn tp-btn-primary p-2.5"
                          aria-label="Save subject"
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
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-sm font-medium break-words" style={{ color: 'var(--text-primary)' }}>
                          {subj.name}
                        </span>
                        <span
                          className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full shrink-0"
                          style={
                            subj.isBuiltIn
                              ? { backgroundColor: 'var(--bg-elevated)', color: 'var(--text-muted)' }
                              : { backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }
                          }
                        >
                          {subj.isBuiltIn ? 'Built-in' : 'Custom'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(subj.id);
                            setEditingName(subj.name);
                            setEditError(null);
                          }}
                          className="p-2 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
                          style={{ color: 'var(--text-secondary)' }}
                          aria-label={`Edit ${subj.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {!subj.isBuiltIn && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(subj.id, subj.name)}
                            className="p-2 rounded-lg hover:bg-[var(--status-fail-bg)] cursor-pointer"
                            style={{ color: 'var(--status-fail)' }}
                            aria-label={`Delete ${subj.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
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
