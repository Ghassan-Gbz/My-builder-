import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  ClipboardPlus,
  Clock,
  FileSpreadsheet,
  GraduationCap,
  History,
  Info,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { DEVELOPER_CREDIT } from '../constants/defaults';
import { useApp } from '../context/AppContext';
import { evaluateStoredEntries } from '../engine/calculations';
import type { RouteName } from '../types';
import { formatPercentage, formatTeacherName } from '../utils/format';

export const DashboardScreen: React.FC = () => {
  const {
    classes,
    students,
    teachers,
    subjects,
    reports,
    settings,
    activeDraft,
    setDraft,
    confirm,
    notify,
    navigate,
  } = useApp();

  const recentReports = useMemo(() => {
    return reports.slice(0, 5).map((report) => {
      const { summary } = evaluateStoredEntries({
        entries: report.entries,
        totalMarks: report.totalMarks,
        passingMarks: report.passingMarks,
        gradeRules: report.gradeRulesSnapshot,
      });
      return { report, summary };
    });
  }, [reports]);

  const handleDiscardDraft = async () => {
    const ok = await confirm({
      title: 'Discard Unsaved Test Draft?',
      message: 'This removes the in-progress marks entry draft. Already saved reports in History are not affected.',
      confirmLabel: 'Discard Draft',
      destructive: true,
    });
    if (ok) {
      await setDraft(null, true);
      notify('Draft discarded.', 'info');
    }
  };

  const quickActions: Array<{
    title: string;
    subtitle: string;
    route: RouteName;
    icon: React.FC<{ className?: string }>;
    accent?: boolean;
  }> = [
    {
      title: 'Create New Test Report',
      subtitle: 'Configure test & enter marks',
      route: 'new-test',
      icon: ClipboardPlus,
      accent: true,
    },
    {
      title: 'Saved Classes',
      subtitle: `${classes.length} class${classes.length === 1 ? '' : 'es'} (1st–12th)`,
      route: 'classes',
      icon: GraduationCap,
    },
    {
      title: 'Student Management',
      subtitle: `${students.length} registered student${students.length === 1 ? '' : 's'}`,
      route: 'students',
      icon: Users,
    },
    {
      title: 'Teacher Management',
      subtitle: `${teachers.length} saved teacher${teachers.length === 1 ? '' : 's'}`,
      route: 'teachers',
      icon: UserCheck,
    },
    {
      title: 'Subject Management',
      subtitle: `${subjects.length} available subject${subjects.length === 1 ? '' : 's'}`,
      route: 'subjects',
      icon: BookOpen,
    },
    {
      title: 'Report History',
      subtitle: `${reports.length} saved report${reports.length === 1 ? '' : 's'}`,
      route: 'history',
      icon: History,
    },
    {
      title: 'Settings',
      subtitle: 'Themes, grades & backup',
      route: 'settings',
      icon: Settings,
    },
    {
      title: 'About',
      subtitle: 'App info & diagnostics',
      route: 'about',
      icon: Info,
    },
  ];

  return (
    <div className="space-y-5 animate-screen">
      {/* School Identity & Primary Action Hero */}
      <section className="tp-hero-card p-5 sm:p-6 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <BrandMark size={50} className="shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="text-[11px] font-bold uppercase tracking-[0.16em]"
                  style={{ color: 'var(--accent-gold)' }}
                >
                  {settings.schoolName} &middot; {settings.schoolLocation}
                </span>
              </div>
              <h1
                className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5 leading-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                TestPro &mdash; Test &amp; Marks Report
              </h1>
              <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
                Offline examination records, automatic grading, dense ranking &amp; 4-format reports.
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => navigate('new-test')}
              className="tp-btn tp-btn-primary w-full sm:w-auto px-5 py-3 text-sm shadow-md"
            >
              <ClipboardPlus className="w-4 h-4" />
              Create New Test Report
            </button>
          </div>
        </div>
      </section>

      {/* Active Draft Resume Banner */}
      {activeDraft && (
        <section
          className="tp-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            borderColor: 'var(--status-absent-border)',
            backgroundColor: 'var(--status-absent-bg)',
          }}
        >
          <div className="flex items-start gap-3 min-w-0">
            <Clock className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--status-absent)' }} />
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--status-absent)' }}>
                {activeDraft.editingReportId ? 'Editing Report in Progress' : 'Unsaved Test Draft'}
              </div>
              <div className="text-sm font-bold truncate mt-0.5" style={{ color: 'var(--text-primary)' }}>
                Class {activeDraft.classLabel} &middot; {activeDraft.subjectName}
              </div>
              <div className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {activeDraft.rows.length} student{activeDraft.rows.length === 1 ? '' : 's'} &middot; Total {activeDraft.totalMarks} &middot; {activeDraft.dateLabel}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('marks-entry')}
              className="tp-btn tp-btn-primary flex-1 sm:flex-initial text-xs py-2"
            >
              Resume Entry
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="tp-btn tp-btn-secondary p-2.5"
              aria-label="Discard draft"
              title="Discard draft"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Honest Live Overview Metrics */}
      <section aria-label="Overview statistics" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Saved Classes', value: classes.length, route: 'classes' as RouteName },
          { label: 'Total Students', value: students.length, route: 'students' as RouteName },
          { label: 'Saved Teachers', value: teachers.length, route: 'teachers' as RouteName },
          { label: 'Saved Reports', value: reports.length, route: 'history' as RouteName },
        ].map((stat) => (
          <button
            key={stat.label}
            type="button"
            onClick={() => navigate(stat.route)}
            className="tp-card p-4 text-left transition-colors hover:bg-[var(--bg-elevated)] active:scale-[0.99] cursor-pointer"
          >
            <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {stat.label}
            </div>
            <div
              className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1 tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {stat.value}
            </div>
          </button>
        ))}
      </section>

      {/* Quick Access Modules */}
      <section aria-label="Quick navigation">
        <h2
          className="text-xs font-bold uppercase tracking-wider mb-3"
          style={{ color: 'var(--text-secondary)' }}
        >
          Workspace
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                type="button"
                onClick={() => navigate(item.route)}
                className="tp-card p-3.5 sm:p-4 flex items-center gap-3.5 text-left transition-all hover:bg-[var(--bg-elevated)] active:scale-[0.99] cursor-pointer group"
                style={
                  item.accent
                    ? {
                        borderColor: 'var(--accent)',
                        backgroundColor: 'var(--accent-soft)',
                      }
                    : undefined
                }
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: item.accent ? 'var(--accent)' : 'var(--bg-elevated)',
                    color: item.accent ? 'var(--accent-contrast)' : 'var(--accent-text)',
                  }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold leading-snug truncate" style={{ color: 'var(--text-primary)' }}>
                    {item.title}
                  </div>
                  <div className="text-xs truncate mt-0.5 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {item.subtitle}
                  </div>
                </div>
                <ChevronRight
                  className="w-4 h-4 shrink-0 opacity-45 group-hover:opacity-90 transition-opacity"
                  style={{ color: 'var(--text-secondary)' }}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Reports */}
      <section aria-label="Recent reports">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Recent Reports
          </h2>
          {reports.length > 0 && (
            <button
              type="button"
              onClick={() => navigate('history')}
              className="text-xs font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--accent-text)' }}
            >
              View all ({reports.length})
            </button>
          )}
        </div>

        {recentReports.length === 0 ? (
          <div className="tp-card p-6 text-center">
            <div
              className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
            >
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              No Test Reports Yet
            </h3>
            <p className="text-xs max-w-sm mx-auto mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Add your classes, students, and teachers, then create your first test report. Everything stays saved offline on your device.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4">
              <button
                type="button"
                onClick={() => navigate('classes')}
                className="tp-btn tp-btn-secondary text-xs"
              >
                <GraduationCap className="w-4 h-4" />
                Add First Class
              </button>
              <button
                type="button"
                onClick={() => navigate('new-test')}
                className="tp-btn tp-btn-primary text-xs"
              >
                <ClipboardPlus className="w-4 h-4" />
                Create New Test
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentReports.map(({ report, summary }) => (
              <button
                key={report.id}
                type="button"
                onClick={() => navigate({ name: 'report-view', reportId: report.id })}
                className="tp-card w-full p-4 flex items-center justify-between gap-3 text-left transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-md tabular-nums"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                    >
                      {report.classLabel}
                    </span>
                    <span className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                      {report.subjectName}
                    </span>
                    {report.testTitle && (
                      <span className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                        &mdash; {report.testTitle}
                      </span>
                    )}
                  </div>
                  <div className="text-xs mt-1.5 flex items-center gap-x-3 gap-y-1 flex-wrap" style={{ color: 'var(--text-secondary)' }}>
                    <span>{formatTeacherName(report.teacherName)}</span>
                    <span>&middot;</span>
                    <span>{report.dateLabel}</span>
                    <span>&middot;</span>
                    <span className="tabular-nums">{summary.totalStudents} students</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right hidden sm:block">
                    <div className="text-xs font-bold tabular-nums" style={{ color: 'var(--status-pass)' }}>
                      {summary.passedCount} Pass
                      {summary.failedCount > 0 && (
                        <span className="ml-1.5" style={{ color: 'var(--status-fail)' }}>
                          {summary.failedCount} Fail
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {summary.passPercentage !== null
                        ? `${formatPercentage(summary.passPercentage, settings.reportPreferences.percentageDecimals)} pass rate`
                        : 'No scored'}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Subtle App Info Bar (in-app only; never included in reports) */}
      <footer
        className="pt-3 pb-2 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
      >
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--status-pass)' }} />
          100% Offline Local Storage
        </span>
        <span>{DEVELOPER_CREDIT}</span>
      </footer>
    </div>
  );
};
