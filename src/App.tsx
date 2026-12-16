import React, { Component, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ClipboardPlus,
  GraduationCap,
  History,
  Home,
  Info,
  Settings,
  UserCheck,
  Users,
  WifiOff,
} from 'lucide-react';
import { BrandMark } from './components/BrandMark';
import { ConfirmModal } from './components/ConfirmModal';
import { ManualCopyModal } from './components/ManualCopyModal';
import { SplashScreen } from './components/SplashScreen';
import { ToastBar } from './components/ToastBar';
import { APP_SHORT_NAME, DEVELOPER_CREDIT } from './constants/defaults';
import { AppProvider, useApp } from './context/AppContext';
import { AboutScreen } from './screens/AboutScreen';
import { ClassesScreen } from './screens/ClassesScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { MarksEntryScreen } from './screens/MarksEntryScreen';
import { ReportViewerScreen } from './screens/ReportViewerScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { StudentsScreen } from './screens/StudentsScreen';
import { SubjectsScreen } from './screens/SubjectsScreen';
import { TeachersScreen } from './screens/TeachersScreen';
import { TestSetupScreen } from './screens/TestSetupScreen';
import type { RouteName } from './types';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected application error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6 text-center"
          style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
        >
          <div className="tp-card max-w-sm p-6 space-y-3">
            <h1 className="text-lg font-bold">TestPro Encountered an Issue</h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="tp-btn tp-btn-primary w-full"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ROUTE_TITLES: Record<RouteName, string> = {
  dashboard: 'TestPro',
  classes: 'Saved Classes',
  students: 'Student Management',
  teachers: 'Teacher Management',
  subjects: 'Subject Management',
  'new-test': 'Create New Test',
  'marks-entry': 'Marks Entry',
  'report-view': 'Test Report',
  history: 'Report History',
  settings: 'Settings',
  about: 'About TestPro',
};

const SIDEBAR_ITEMS: Array<{
  route: RouteName;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { route: 'dashboard', label: 'Dashboard', icon: Home },
  { route: 'new-test', label: 'New Test Report', icon: ClipboardPlus },
  { route: 'classes', label: 'Saved Classes', icon: GraduationCap },
  { route: 'students', label: 'Students', icon: Users },
  { route: 'teachers', label: 'Teachers', icon: UserCheck },
  { route: 'subjects', label: 'Subjects', icon: BookOpen },
  { route: 'history', label: 'Report History', icon: History },
  { route: 'settings', label: 'Settings', icon: Settings },
  { route: 'about', label: 'About', icon: Info },
];

const MOBILE_TABS: Array<{
  route: RouteName;
  label: string;
  icon: React.FC<{ className?: string }>;
  primary?: boolean;
}> = [
  { route: 'dashboard', label: 'Home', icon: Home },
  { route: 'classes', label: 'Classes', icon: GraduationCap },
  { route: 'new-test', label: 'New Test', icon: ClipboardPlus, primary: true },
  { route: 'history', label: 'History', icon: History },
  { route: 'settings', label: 'Settings', icon: Settings },
];

const AppShell: React.FC = () => {
  const { ready, route, canGoBack, navigate, goBack, settings, activeDraft } = useApp();

  // Short, smooth startup splash (dismissed cleanly once ready and ~500ms elapsed)
  const [minTimeDone, setMinTimeDone] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);

  // Detect virtual keyboard on Android so mobile bottom nav doesn't crowd inputs
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => setMinTimeDone(true), prefersReduced ? 80 : 480);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (ready && minTimeDone && showSplash && !splashFading) {
      setSplashFading(true);
      const t = window.setTimeout(() => setShowSplash(false), 210);
      return () => window.clearTimeout(t);
    }
  }, [ready, minTimeDone, showSplash, splashFading]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const initialHeight = window.innerHeight;
    const onResize = () => {
      const ratio = vv.height / Math.max(initialHeight, window.innerHeight);
      setKeyboardOpen(ratio < 0.78);
    };
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);

  const hideBottomNav = route.name === 'marks-entry' || keyboardOpen;

  const isSidebarActive = (itemRoute: RouteName) => {
    if (route.name === itemRoute) return true;
    if (itemRoute === 'new-test' && route.name === 'marks-entry') return true;
    if (itemRoute === 'history' && route.name === 'report-view') return true;
    return false;
  };

  const renderScreen = () => {
    switch (route.name) {
      case 'dashboard':
        return <DashboardScreen />;
      case 'classes':
        return <ClassesScreen />;
      case 'students':
        return <StudentsScreen />;
      case 'teachers':
        return <TeachersScreen />;
      case 'subjects':
        return <SubjectsScreen />;
      case 'new-test':
        return <TestSetupScreen />;
      case 'marks-entry':
        return <MarksEntryScreen />;
      case 'report-view':
        return <ReportViewerScreen />;
      case 'history':
        return <HistoryScreen />;
      case 'settings':
        return <SettingsScreen />;
      case 'about':
        return <AboutScreen />;
      default:
        return <DashboardScreen />;
    }
  };

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}>
      {/* Desktop / Tablet Navigation Sidebar */}
      <aside
        className="hidden md:flex md:flex-col md:w-60 md:fixed md:inset-y-0 md:left-0 border-r z-20"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="p-4 border-b flex items-center gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <BrandMark size={38} className="shrink-0" />
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight leading-none">{APP_SHORT_NAME}</div>
            <div
              className="text-[10px] font-bold uppercase tracking-wider truncate mt-1"
              style={{ color: 'var(--accent-gold)' }}
            >
              {settings.schoolLocation}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isSidebarActive(item.route);
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => navigate(item.route)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer text-left"
                style={
                  active
                    ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate flex-1">{item.label}</span>
                {item.route === 'new-test' && activeDraft && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--status-absent)' }}
                    title="Unsaved draft in progress"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div
          className="p-3.5 border-t text-[11px] space-y-1"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          <div className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--status-pass)' }}>
            <WifiOff className="w-3 h-3" />
            Offline Mode Ready
          </div>
          <div className="truncate">{DEVELOPER_CREDIT}</div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-60">
        {/* Top Header Bar */}
        <header
          className="sticky top-0 z-20 border-b backdrop-blur-md pt-safe"
          style={{
            backgroundColor: 'var(--bg-canvas-alpha)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {canGoBack ? (
                <button
                  type="button"
                  onClick={goBack}
                  className="p-2 -ml-2 rounded-xl hover:bg-[var(--bg-hover)] active:scale-95 transition-transform cursor-pointer"
                  aria-label="Go back"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              ) : (
                <div className="md:hidden">
                  <BrandMark size={30} />
                </div>
              )}
              <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                {ROUTE_TITLES[route.name]}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border"
                style={{
                  backgroundColor: 'var(--status-pass-bg)',
                  borderColor: 'var(--status-pass-border)',
                  color: 'var(--status-pass)',
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--status-pass)' }} />
                Offline
              </span>
            </div>
          </div>
        </header>

        {/* Scrollable Screen Body */}
        <main className={`flex-1 max-w-5xl w-full mx-auto px-safe py-4 sm:py-5 ${hideBottomNav ? 'pb-8' : 'pb-24 md:pb-8'}`}>
          {ready ? renderScreen() : null}
        </main>
      </div>

      {/* Android-Friendly Bottom Navigation (Mobile only) */}
      {!hideBottomNav && (
        <nav
          aria-label="Mobile bottom navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-20 border-t pb-safe backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-surface-alpha)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="grid grid-cols-5 h-16 px-1">
            {MOBILE_TABS.map((tab) => {
              const Icon = tab.icon;
              const active =
                route.name === tab.route ||
                (tab.route === 'history' && route.name === 'report-view') ||
                (tab.route === 'classes' && route.name === 'students');

              if (tab.primary) {
                return (
                  <button
                    key={tab.route}
                    type="button"
                    onClick={() => navigate('new-test')}
                    className="flex flex-col items-center justify-center gap-0.5 cursor-pointer relative"
                    aria-label={tab.label}
                  >
                    <span
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-md -mt-4 border-2"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                        borderColor: 'var(--bg-surface)',
                      }}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="text-[10px] font-bold" style={{ color: 'var(--accent-text)' }}>
                      {tab.label}
                    </span>
                  </button>
                );
              }

              return (
                <button
                  key={tab.route}
                  type="button"
                  onClick={() => navigate(tab.route)}
                  className="flex flex-col items-center justify-center gap-1 cursor-pointer"
                  style={{ color: active ? 'var(--accent-text)' : 'var(--text-muted)' }}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-semibold leading-none">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Global Overlays */}
      <ConfirmModal />
      <ManualCopyModal />
      <ToastBar />
      {showSplash && (
        <SplashScreen
          fading={splashFading}
          onSkip={() => {
            if (ready) {
              setSplashFading(true);
              window.setTimeout(() => setShowSplash(false), 120);
            }
          }}
        />
      )}
    </div>
  );
};

export function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </AppErrorBoundary>
  );
}

export default App;
