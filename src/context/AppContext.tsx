import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildBackupPayload,
  buildDefaultSubjects,
  cloneDefaultSettings,
  dbClearAllData,
  dbClearReports,
  dbDeleteClassWithStudents,
  dbDeleteReport,
  dbDeleteStudent,
  dbDeleteStudents,
  dbDeleteSubject,
  dbDeleteTeacher,
  dbRestoreBackup,
  dbSaveActiveDraft,
  dbSaveClass,
  dbSaveReport,
  dbSaveSettings,
  dbSaveStudents,
  dbSaveSubject,
  dbSaveSubjects,
  dbSaveTeacher,
  loadDatabaseSnapshot,
  readCachedTheme,
} from '../db/database';
import { createSampleDataset } from '../db/sampleData';
import type {
  ActiveDraft,
  AppSettings,
  BackupPayload,
  ClassRecord,
  RouteName,
  RouteState,
  StorageMode,
  StudentRecord,
  SubjectRecord,
  TeacherRecord,
  TestReportRecord,
  ThemeId,
  ToastItem,
  ToastVariant,
} from '../types';
import { formatClassLabel, generateId, normalizeKey } from '../utils/format';
import {
  parseBulkStudentNames,
  validatePersonName,
  validateSectionName,
  validateSubjectName,
} from '../utils/validation';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  requireCheckboxLabel?: string;
}

interface ConfirmRequest extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

interface ManualCopyState {
  title: string;
  content: string;
}

export interface MutationResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface AppContextValue {
  ready: boolean;
  storageMode: StorageMode;
  classes: ClassRecord[];
  students: StudentRecord[];
  teachers: TeacherRecord[];
  subjects: SubjectRecord[];
  reports: TestReportRecord[];
  settings: AppSettings;
  activeDraft: ActiveDraft | null;

  // Navigation
  route: RouteState;
  canGoBack: boolean;
  navigate: (next: RouteState | RouteName, options?: { replace?: boolean }) => void;
  goBack: () => void;

  // Feedback & Modals
  toasts: ToastItem[];
  notify: (message: string, variant?: ToastVariant) => void;
  dismissToast: (id: string) => void;
  confirmDialog: ConfirmRequest | null;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  closeConfirm: (result: boolean) => void;
  manualCopy: ManualCopyState | null;
  openManualCopy: (title: string, content: string) => void;
  closeManualCopy: () => void;

  // Class operations
  addClass: (gradeNumber: number, section?: string) => Promise<MutationResult<ClassRecord>>;
  clearClassStudents: (classId: string) => Promise<MutationResult<number>>;
  deleteClass: (classId: string) => Promise<MutationResult>;

  // Student operations
  addStudent: (classId: string, rawName: string) => Promise<MutationResult<StudentRecord>>;
  addStudentsBulk: (
    classId: string,
    rawText: string
  ) => Promise<MutationResult<{ added: number; duplicates: string[]; invalid: string[] }>>;
  updateStudent: (studentId: string, rawName: string) => Promise<MutationResult<StudentRecord>>;
  deleteStudent: (studentId: string) => Promise<MutationResult>;

  // Teacher operations
  addTeacher: (rawName: string, setAsDefault?: boolean) => Promise<MutationResult<TeacherRecord>>;
  updateTeacher: (teacherId: string, rawName: string) => Promise<MutationResult<TeacherRecord>>;
  deleteTeacher: (teacherId: string) => Promise<MutationResult>;
  selectDefaultTeacher: (teacherId: string | null) => Promise<void>;

  // Subject operations
  addSubject: (rawName: string) => Promise<MutationResult<SubjectRecord>>;
  updateSubject: (subjectId: string, rawName: string) => Promise<MutationResult<SubjectRecord>>;
  deleteSubject: (subjectId: string) => Promise<MutationResult>;
  restoreBuiltInSubjects: () => Promise<MutationResult<number>>;

  // Draft & Report operations
  setDraft: (draft: ActiveDraft | null, persistImmediately?: boolean) => Promise<void>;
  saveReport: (report: TestReportRecord) => Promise<MutationResult<TestReportRecord>>;
  deleteReport: (reportId: string) => Promise<MutationResult>;
  clearAllReports: () => Promise<MutationResult>;

  // Settings & Data management
  updateSettings: (next: AppSettings) => Promise<MutationResult>;
  setTheme: (theme: ThemeId) => Promise<void>;
  exportBackupPayload: () => BackupPayload;
  restoreFromBackup: (payload: BackupPayload) => Promise<MutationResult>;
  clearAllData: () => Promise<MutationResult>;
  loadSampleData: () => Promise<MutationResult<string>>;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_META_COLOR: Record<ThemeId, string> = {
  obsidian: '#0b0f16',
  emerald: '#09110e',
  light: '#f2f5f9',
};

function applyThemeToDom(theme: ThemeId) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', THEME_META_COLOR[theme]);
  }
}

function routeToHash(route: RouteState): string {
  const params = new URLSearchParams();
  if (route.classId) params.set('c', route.classId);
  if (route.reportId) params.set('r', route.reportId);
  const qs = params.toString();
  return `#/${route.name}${qs ? `?${qs}` : ''}`;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [storageMode, setStorageMode] = useState<StorageMode>('indexeddb');
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [reports, setReports] = useState<TestReportRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const def = cloneDefaultSettings();
    const cached = readCachedTheme();
    if (cached) {
      def.theme = cached;
      applyThemeToDom(cached);
    }
    return def;
  });
  const [activeDraft, setActiveDraft] = useState<ActiveDraft | null>(null);

  // Navigation stack for reliable Android WebView back-button behavior
  const [navStack, setNavStack] = useState<RouteState[]>([{ name: 'dashboard' }]);
  const route = navStack[navStack.length - 1] ?? { name: 'dashboard' };
  const canGoBack = navStack.length > 1 && route.name !== 'dashboard';

  // Feedback
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmRequest | null>(null);
  const [manualCopy, setManualCopy] = useState<ManualCopyState | null>(null);

  const confirmRef = useRef<ConfirmRequest | null>(null);
  confirmRef.current = confirmDialog;

  const manualCopyRef = useRef<ManualCopyState | null>(null);
  manualCopyRef.current = manualCopy;

  const draftTimerRef = useRef<number | null>(null);
  const latestDraftRef = useRef<ActiveDraft | null>(null);

  const notify = useCallback((message: string, variant: ToastVariant = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setConfirmDialog({ ...options, resolve });
    });
  }, []);

  const closeConfirm = useCallback((result: boolean) => {
    setConfirmDialog((curr) => {
      if (curr) curr.resolve(result);
      return null;
    });
  }, []);

  const openManualCopy = useCallback((title: string, content: string) => {
    setManualCopy({ title, content });
  }, []);

  const closeManualCopy = useCallback(() => {
    setManualCopy(null);
  }, []);

  // Load database on startup
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const snap = await loadDatabaseSnapshot();
        if (!mounted) return;
        setClasses(snap.classes);
        setStudents(snap.students);
        setTeachers(snap.teachers);
        setSubjects(snap.subjects);
        setReports(snap.reports);
        setSettings(snap.settings);
        setActiveDraft(snap.activeDraft);
        latestDraftRef.current = snap.activeDraft;
        setStorageMode(snap.storageMode);
        applyThemeToDom(snap.settings.theme);

        if (snap.warnings.length > 0) {
          notify(`${snap.warnings.length} corrupted record(s) skipped safely.`, 'warning');
        }
      } catch (err) {
        if (!mounted) return;
        notify(
          err instanceof Error ? `Storage load error: ${err.message}` : 'Could not load local storage.',
          'error'
        );
      } finally {
        if (mounted) setReady(true);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [notify]);

  // Flush pending draft write when page hides/backgrounds on Android
  useEffect(() => {
    const flushDraft = () => {
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
        draftTimerRef.current = null;
        void dbSaveActiveDraft(latestDraftRef.current).catch(() => {});
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushDraft();
    };
    window.addEventListener('pagehide', flushDraft);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushDraft);
      document.removeEventListener('visibilitychange', onVisibility);
      flushDraft();
    };
  }, []);

  // Sync initial history state & handle Android WebView back button
  useEffect(() => {
    try {
      window.history.replaceState({ tpDepth: 0 }, '', '#/dashboard');
    } catch {
      // Safe fallback on restrictive file:// WebViews
    }

    const onPopState = () => {
      if (confirmRef.current) {
        confirmRef.current.resolve(false);
        setConfirmDialog(null);
        try {
          window.history.pushState({ tpModalRestore: true }, '', window.location.hash || '#/dashboard');
        } catch {
          // ignore
        }
        return;
      }
      if (manualCopyRef.current) {
        setManualCopy(null);
        try {
          window.history.pushState({ tpModalRestore: true }, '', window.location.hash || '#/dashboard');
        } catch {
          // ignore
        }
        return;
      }
      setNavStack((prev) => {
        if (prev.length <= 1) return prev;
        return prev.slice(0, -1);
      });
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextInput: RouteState | RouteName, options?: { replace?: boolean }) => {
    const next: RouteState = typeof nextInput === 'string' ? { name: nextInput } : nextInput;
    setNavStack((prev) => {
      const current = prev[prev.length - 1];
      if (
        current &&
        current.name === next.name &&
        current.classId === next.classId &&
        current.reportId === next.reportId
      ) {
        return prev;
      }
      if (next.name === 'dashboard') {
        try {
          window.history.replaceState({ tpDepth: 0 }, '', '#/dashboard');
        } catch {
          // ignore
        }
        return [{ name: 'dashboard' }];
      }
      if (options?.replace) {
        const updated = [...prev.slice(0, -1), next];
        try {
          window.history.replaceState({ tpDepth: updated.length - 1 }, '', routeToHash(next));
        } catch {
          // ignore
        }
        return updated;
      }
      const updated = [...prev, next];
      try {
        window.history.pushState({ tpDepth: updated.length - 1 }, '', routeToHash(next));
      } catch {
        // ignore
      }
      return updated;
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const goBack = useCallback(() => {
    setNavStack((prev) => {
      if (prev.length <= 1) return [{ name: 'dashboard' }];
      const nextStack = prev.slice(0, -1);
      const top = nextStack[nextStack.length - 1];
      try {
        window.history.replaceState({ tpDepth: nextStack.length - 1 }, '', routeToHash(top));
      } catch {
        // ignore
      }
      return nextStack;
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  /* -------------------- Classes -------------------- */
  const addClass = useCallback(
    async (gradeNumber: number, sectionRaw = ''): Promise<MutationResult<ClassRecord>> => {
      if (!Number.isInteger(gradeNumber) || gradeNumber < 1 || gradeNumber > 12) {
        return { ok: false, error: 'Class must be between 1st and 12th.' };
      }
      const secCheck = validateSectionName(sectionRaw);
      if (!secCheck.valid) return { ok: false, error: secCheck.error };
      const section = secCheck.value ?? '';

      const duplicate = classes.some(
        (c) => c.gradeNumber === gradeNumber && normalizeKey(c.section) === normalizeKey(section)
      );
      if (duplicate) {
        return {
          ok: false,
          error: `Class ${formatClassLabel(gradeNumber, section)} already exists.`,
        };
      }

      const now = new Date().toISOString();
      const record: ClassRecord = {
        id: generateId('cls'),
        gradeNumber,
        section,
        createdAt: now,
        updatedAt: now,
      };

      try {
        await dbSaveClass(record);
        setClasses((prev) =>
          [...prev, record].sort(
            (a, b) => a.gradeNumber - b.gradeNumber || a.section.localeCompare(b.section)
          )
        );
        return { ok: true, data: record };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to save class.' };
      }
    },
    [classes]
  );

  const clearClassStudents = useCallback(
    async (classId: string): Promise<MutationResult<number>> => {
      const ids = students.filter((s) => s.classId === classId).map((s) => s.id);
      if (ids.length === 0) return { ok: true, data: 0 };
      try {
        await dbDeleteStudents(ids);
        const set = new Set(ids);
        setStudents((prev) => prev.filter((s) => !set.has(s.id)));
        return { ok: true, data: ids.length };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to clear students.' };
      }
    },
    [students]
  );

  const deleteClass = useCallback(
    async (classId: string): Promise<MutationResult> => {
      const studentIds = students.filter((s) => s.classId === classId).map((s) => s.id);
      try {
        await dbDeleteClassWithStudents(classId, studentIds);
        setClasses((prev) => prev.filter((c) => c.id !== classId));
        setStudents((prev) => prev.filter((s) => s.classId !== classId));
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to delete class.' };
      }
    },
    [students]
  );

  /* -------------------- Students -------------------- */
  const addStudent = useCallback(
    async (classId: string, rawName: string): Promise<MutationResult<StudentRecord>> => {
      if (!classId) return { ok: false, error: 'Please select a class first.' };
      const check = validatePersonName(rawName, 'Student name');
      if (!check.valid || !check.value) return { ok: false, error: check.error };
      const name = check.value;

      const key = normalizeKey(name);
      const exists = students.some((s) => s.classId === classId && normalizeKey(s.name) === key);
      if (exists) {
        return { ok: false, error: `"${name}" is already in this class.` };
      }

      const now = new Date().toISOString();
      const record: StudentRecord = {
        id: generateId('stu'),
        classId,
        name,
        createdAt: now,
        updatedAt: now,
      };

      try {
        await dbSaveStudents([record]);
        setStudents((prev) => [...prev, record]);
        return { ok: true, data: record };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to add student.' };
      }
    },
    [students]
  );

  const addStudentsBulk = useCallback(
    async (
      classId: string,
      rawText: string
    ): Promise<MutationResult<{ added: number; duplicates: string[]; invalid: string[] }>> => {
      if (!classId) return { ok: false, error: 'Please select a class first.' };
      const existingNames = students.filter((s) => s.classId === classId).map((s) => s.name);
      const parsed = parseBulkStudentNames(rawText, existingNames);

      if (parsed.toAdd.length === 0) {
        if (parsed.duplicates.length > 0) {
          return {
            ok: false,
            error: `All ${parsed.duplicates.length} name(s) are already in this class.`,
          };
        }
        return { ok: false, error: 'Please enter at least one valid student name.' };
      }

      const baseTime = Date.now();
      const newRecords: StudentRecord[] = parsed.toAdd.map((name, i) => {
        const iso = new Date(baseTime + i).toISOString();
        return {
          id: generateId('stu'),
          classId,
          name,
          createdAt: iso,
          updatedAt: iso,
        };
      });

      try {
        await dbSaveStudents(newRecords);
        setStudents((prev) => [...prev, ...newRecords]);
        return {
          ok: true,
          data: {
            added: newRecords.length,
            duplicates: parsed.duplicates,
            invalid: parsed.invalid,
          },
        };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to save students.' };
      }
    },
    [students]
  );

  const updateStudent = useCallback(
    async (studentId: string, rawName: string): Promise<MutationResult<StudentRecord>> => {
      const existing = students.find((s) => s.id === studentId);
      if (!existing) return { ok: false, error: 'Student not found.' };

      const check = validatePersonName(rawName, 'Student name');
      if (!check.valid || !check.value) return { ok: false, error: check.error };
      const name = check.value;

      const key = normalizeKey(name);
      const duplicate = students.some(
        (s) => s.id !== studentId && s.classId === existing.classId && normalizeKey(s.name) === key
      );
      if (duplicate) {
        return { ok: false, error: `"${name}" is already in this class.` };
      }

      const updated: StudentRecord = {
        ...existing,
        name,
        updatedAt: new Date().toISOString(),
      };

      try {
        await dbSaveStudents([updated]);
        setStudents((prev) => prev.map((s) => (s.id === studentId ? updated : s)));
        return { ok: true, data: updated };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to update student.' };
      }
    },
    [students]
  );

  const deleteStudent = useCallback(async (studentId: string): Promise<MutationResult> => {
    try {
      await dbDeleteStudent(studentId);
      setStudents((prev) => prev.filter((s) => s.id !== studentId));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to remove student.' };
    }
  }, []);

  /* -------------------- Teachers -------------------- */
  const selectDefaultTeacher = useCallback(
    async (teacherId: string | null) => {
      const nextSettings: AppSettings = { ...settings, selectedTeacherId: teacherId };
      try {
        await dbSaveSettings(nextSettings);
        setSettings(nextSettings);
      } catch {
        // Ignore non-fatal setting update failure
      }
    },
    [settings]
  );

  const addTeacher = useCallback(
    async (rawName: string, setAsDefault = false): Promise<MutationResult<TeacherRecord>> => {
      const check = validatePersonName(rawName, 'Teacher name');
      if (!check.valid || !check.value) return { ok: false, error: check.error };
      const name = check.value;

      const key = normalizeKey(name);
      if (teachers.some((t) => normalizeKey(t.name) === key)) {
        return { ok: false, error: `Teacher "${name}" already exists.` };
      }

      const now = new Date().toISOString();
      const record: TeacherRecord = {
        id: generateId('tch'),
        name,
        createdAt: now,
        updatedAt: now,
      };

      try {
        await dbSaveTeacher(record);
        setTeachers((prev) => [...prev, record]);
        if (setAsDefault || !settings.selectedTeacherId) {
          const nextSettings = { ...settings, selectedTeacherId: record.id };
          await dbSaveSettings(nextSettings);
          setSettings(nextSettings);
        }
        return { ok: true, data: record };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to save teacher.' };
      }
    },
    [teachers, settings]
  );

  const updateTeacher = useCallback(
    async (teacherId: string, rawName: string): Promise<MutationResult<TeacherRecord>> => {
      const existing = teachers.find((t) => t.id === teacherId);
      if (!existing) return { ok: false, error: 'Teacher not found.' };

      const check = validatePersonName(rawName, 'Teacher name');
      if (!check.valid || !check.value) return { ok: false, error: check.error };
      const name = check.value;

      const key = normalizeKey(name);
      if (teachers.some((t) => t.id !== teacherId && normalizeKey(t.name) === key)) {
        return { ok: false, error: `Teacher "${name}" already exists.` };
      }

      const updated: TeacherRecord = { ...existing, name, updatedAt: new Date().toISOString() };
      try {
        await dbSaveTeacher(updated);
        setTeachers((prev) => prev.map((t) => (t.id === teacherId ? updated : t)));
        return { ok: true, data: updated };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to update teacher.' };
      }
    },
    [teachers]
  );

  const deleteTeacher = useCallback(
    async (teacherId: string): Promise<MutationResult> => {
      try {
        await dbDeleteTeacher(teacherId);
        const remaining = teachers.filter((t) => t.id !== teacherId);
        setTeachers(remaining);
        if (settings.selectedTeacherId === teacherId) {
          const nextSettings = {
            ...settings,
            selectedTeacherId: remaining[0]?.id ?? null,
          };
          await dbSaveSettings(nextSettings);
          setSettings(nextSettings);
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to remove teacher.' };
      }
    },
    [teachers, settings]
  );

  /* -------------------- Subjects -------------------- */
  const addSubject = useCallback(
    async (rawName: string): Promise<MutationResult<SubjectRecord>> => {
      const check = validateSubjectName(rawName, 'Subject name');
      if (!check.valid || !check.value) return { ok: false, error: check.error };
      const name = check.value;

      const key = normalizeKey(name);
      if (subjects.some((s) => normalizeKey(s.name) === key)) {
        return { ok: false, error: `Subject "${name}" already exists.` };
      }

      const now = new Date().toISOString();
      const record: SubjectRecord = {
        id: generateId('subj'),
        name,
        isBuiltIn: false,
        createdAt: now,
        updatedAt: now,
      };

      try {
        await dbSaveSubject(record);
        setSubjects((prev) => [...prev, record]);
        return { ok: true, data: record };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to save subject.' };
      }
    },
    [subjects]
  );

  const updateSubject = useCallback(
    async (subjectId: string, rawName: string): Promise<MutationResult<SubjectRecord>> => {
      const existing = subjects.find((s) => s.id === subjectId);
      if (!existing) return { ok: false, error: 'Subject not found.' };

      const check = validateSubjectName(rawName, 'Subject name');
      if (!check.valid || !check.value) return { ok: false, error: check.error };
      const name = check.value;

      const key = normalizeKey(name);
      if (subjects.some((s) => s.id !== subjectId && normalizeKey(s.name) === key)) {
        return { ok: false, error: `Subject "${name}" already exists.` };
      }

      const updated: SubjectRecord = { ...existing, name, updatedAt: new Date().toISOString() };
      try {
        await dbSaveSubject(updated);
        setSubjects((prev) => prev.map((s) => (s.id === subjectId ? updated : s)));
        return { ok: true, data: updated };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to update subject.' };
      }
    },
    [subjects]
  );

  const deleteSubject = useCallback(
    async (subjectId: string): Promise<MutationResult> => {
      const existing = subjects.find((s) => s.id === subjectId);
      if (!existing) return { ok: false, error: 'Subject not found.' };
      if (existing.isBuiltIn) {
        return { ok: false, error: 'Built-in subjects cannot be deleted. You can edit them or add custom subjects.' };
      }
      try {
        await dbDeleteSubject(subjectId);
        setSubjects((prev) => prev.filter((s) => s.id !== subjectId));
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to delete subject.' };
      }
    },
    [subjects]
  );

  const restoreBuiltInSubjects = useCallback(async (): Promise<MutationResult<number>> => {
    const defaults = buildDefaultSubjects();
    const existingKeys = new Set(subjects.map((s) => normalizeKey(s.name)));
    const toRestore = defaults.filter((d) => !existingKeys.has(normalizeKey(d.name)));
    if (toRestore.length === 0) return { ok: true, data: 0 };

    // Ensure IDs don't overwrite an edited built-in subject unexpectedly
    const existingIds = new Set(subjects.map((s) => s.id));
    const finalRecords = toRestore.map((r) =>
      existingIds.has(r.id) ? { ...r, id: generateId('subj_builtin') } : r
    );

    try {
      await dbSaveSubjects(finalRecords);
      setSubjects((prev) => [...prev, ...finalRecords]);
      return { ok: true, data: finalRecords.length };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to restore subjects.' };
    }
  }, [subjects]);

  /* -------------------- Draft & Reports -------------------- */
  const setDraft = useCallback(async (draft: ActiveDraft | null, persistImmediately = false) => {
    setActiveDraft(draft);
    latestDraftRef.current = draft;

    if (draftTimerRef.current !== null) {
      window.clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }

    if (persistImmediately || draft === null) {
      try {
        await dbSaveActiveDraft(draft);
      } catch {
        // Non-fatal; will retry on next update
      }
    } else {
      draftTimerRef.current = window.setTimeout(() => {
        draftTimerRef.current = null;
        void dbSaveActiveDraft(latestDraftRef.current).catch(() => {});
      }, 280);
    }
  }, []);

  const saveReport = useCallback(
    async (report: TestReportRecord): Promise<MutationResult<TestReportRecord>> => {
      try {
        await dbSaveReport(report);
        setReports((prev) => {
          const exists = prev.some((r) => r.id === report.id);
          const next = exists ? prev.map((r) => (r.id === report.id ? report : r)) : [report, ...prev];
          return next.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });
        return { ok: true, data: report };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to save report.' };
      }
    },
    []
  );

  const deleteReport = useCallback(async (reportId: string): Promise<MutationResult> => {
    try {
      await dbDeleteReport(reportId);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to delete report.' };
    }
  }, []);

  const clearAllReports = useCallback(async (): Promise<MutationResult> => {
    try {
      await dbClearReports();
      setReports([]);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to clear history.' };
    }
  }, []);

  /* -------------------- Settings & Data -------------------- */
  const updateSettings = useCallback(async (next: AppSettings): Promise<MutationResult> => {
    try {
      await dbSaveSettings(next);
      setSettings(next);
      applyThemeToDom(next.theme);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to save settings.' };
    }
  }, []);

  const setTheme = useCallback(
    async (theme: ThemeId) => {
      const next = { ...settings, theme };
      applyThemeToDom(theme);
      setSettings(next);
      try {
        await dbSaveSettings(next);
      } catch {
        notify('Theme applied for this session (could not persist).', 'warning');
      }
    },
    [settings, notify]
  );

  const exportBackupPayload = useCallback((): BackupPayload => {
    return buildBackupPayload({
      classes,
      students,
      teachers,
      subjects,
      reports,
      settings,
    });
  }, [classes, students, teachers, subjects, reports, settings]);

  const restoreFromBackup = useCallback(async (payload: BackupPayload): Promise<MutationResult> => {
    try {
      const snap = await dbRestoreBackup(payload);
      setClasses(snap.classes);
      setStudents(snap.students);
      setTeachers(snap.teachers);
      setSubjects(snap.subjects);
      setReports(snap.reports);
      setSettings(snap.settings);
      setActiveDraft(null);
      latestDraftRef.current = null;
      applyThemeToDom(snap.settings.theme);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? `Restore failed — existing data was kept intact (${err.message}).`
            : 'Restore failed — existing data was kept intact.',
      };
    }
  }, []);

  const clearAllData = useCallback(async (): Promise<MutationResult> => {
    try {
      const snap = await dbClearAllData();
      setClasses(snap.classes);
      setStudents(snap.students);
      setTeachers(snap.teachers);
      setSubjects(snap.subjects);
      setReports(snap.reports);
      setSettings(snap.settings);
      setActiveDraft(null);
      latestDraftRef.current = null;
      applyThemeToDom(snap.settings.theme);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to clear data.' };
    }
  }, []);

  const loadSampleData = useCallback(async (): Promise<MutationResult<string>> => {
    const { sampleClass, sampleStudents, sampleTeacher, sampleReport } = createSampleDataset();
    try {
      // Avoid duplicate 10th (Sample) if already loaded
      const existingSampleClass = classes.find(
        (c) => c.gradeNumber === 10 && normalizeKey(c.section) === 'sample'
      );
      const targetClassId = existingSampleClass ? existingSampleClass.id : sampleClass.id;
      if (!existingSampleClass) {
        await dbSaveClass(sampleClass);
        await dbSaveStudents(sampleStudents);
        setClasses((prev) =>
          [...prev, sampleClass].sort(
            (a, b) => a.gradeNumber - b.gradeNumber || a.section.localeCompare(b.section)
          )
        );
        setStudents((prev) => [...prev, ...sampleStudents]);
      }

      const existingTeacher = teachers.find(
        (t) => normalizeKey(t.name) === normalizeKey(sampleTeacher.name)
      );
      const targetTeacher = existingTeacher ?? sampleTeacher;
      if (!existingTeacher) {
        await dbSaveTeacher(sampleTeacher);
        setTeachers((prev) => [...prev, sampleTeacher]);
      }

      const reportToSave: TestReportRecord = {
        ...sampleReport,
        classId: targetClassId,
        teacherId: targetTeacher.id,
        schoolName: settings.schoolName,
        schoolLocation: settings.schoolLocation,
      };
      await dbSaveReport(reportToSave);
      setReports((prev) => [reportToSave, ...prev]);

      if (!settings.selectedTeacherId) {
        const nextSettings = { ...settings, selectedTeacherId: targetTeacher.id };
        await dbSaveSettings(nextSettings);
        setSettings(nextSettings);
      }

      return { ok: true, data: reportToSave.id };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to load sample data.' };
    }
  }, [classes, teachers, settings]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      storageMode,
      classes,
      students,
      teachers,
      subjects,
      reports,
      settings,
      activeDraft,
      route,
      canGoBack,
      navigate,
      goBack,
      toasts,
      notify,
      dismissToast,
      confirmDialog,
      confirm,
      closeConfirm,
      manualCopy,
      openManualCopy,
      closeManualCopy,
      addClass,
      clearClassStudents,
      deleteClass,
      addStudent,
      addStudentsBulk,
      updateStudent,
      deleteStudent,
      addTeacher,
      updateTeacher,
      deleteTeacher,
      selectDefaultTeacher,
      addSubject,
      updateSubject,
      deleteSubject,
      restoreBuiltInSubjects,
      setDraft,
      saveReport,
      deleteReport,
      clearAllReports,
      updateSettings,
      setTheme,
      exportBackupPayload,
      restoreFromBackup,
      clearAllData,
      loadSampleData,
    }),
    [
      ready,
      storageMode,
      classes,
      students,
      teachers,
      subjects,
      reports,
      settings,
      activeDraft,
      route,
      canGoBack,
      navigate,
      goBack,
      toasts,
      notify,
      dismissToast,
      confirmDialog,
      confirm,
      closeConfirm,
      manualCopy,
      openManualCopy,
      closeManualCopy,
      addClass,
      clearClassStudents,
      deleteClass,
      addStudent,
      addStudentsBulk,
      updateStudent,
      deleteStudent,
      addTeacher,
      updateTeacher,
      deleteTeacher,
      selectDefaultTeacher,
      addSubject,
      updateSubject,
      deleteSubject,
      restoreBuiltInSubjects,
      setDraft,
      saveReport,
      deleteReport,
      clearAllReports,
      updateSettings,
      setTheme,
      exportBackupPayload,
      restoreFromBackup,
      clearAllData,
      loadSampleData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
