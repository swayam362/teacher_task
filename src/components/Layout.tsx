import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  History,
  LayoutDashboard,
  Menu,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import schemaSql from '../../supabase/schema.sql?raw';
import { getSupabaseMaskedUrl } from '../services/supabaseClient';
import { AppSettings, PersistenceState } from '../types/timetable';

export type NavTab =
  | 'dashboard'
  | 'timetable'
  | 'assistant'
  | 'history'
  | 'notifications'
  | 'settings';

export interface ToastNotice {
  id: string;
  kind: 'success' | 'error';
  message: string;
}

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  persistence: PersistenceState;
  settings: AppSettings;
  unreadNotifications: number;
  disruptionsCount: number;
  onResetAll: () => void;
  onReconnectSupabase: () => void;
  isResetting: boolean;
  toast: ToastNotice | null;
  onDismissToast: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'timetable', label: "Today's Timetable", icon: CalendarDays },
  { id: 'assistant', label: 'Rescue Assistant', icon: Sparkles },
  { id: 'history', label: 'Disruption History', icon: History },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Layout({
  activeTab,
  onSelectTab,
  persistence,
  settings,
  unreadNotifications,
  disruptionsCount,
  onResetAll,
  onReconnectSupabase,
  isResetting,
  toast,
  onDismissToast,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copiedBannerSql, setCopiedBannerSql] = useState(false);

  const supabaseUrl = getSupabaseMaskedUrl();
  const projectRefMatch = supabaseUrl.match(/https:\/\/([^.]+)\.supabase\.co/);
  const sqlEditorUrl = projectRefMatch
    ? `https://supabase.com/dashboard/project/${projectRefMatch[1]}/sql/new`
    : 'https://supabase.com/dashboard';

  const handleCopySqlFromBanner = async () => {
    try {
      await navigator.clipboard.writeText(schemaSql);
      setCopiedBannerSql(true);
      setTimeout(() => setCopiedBannerSql(false), 2000);
    } catch {
      // Ignore
    }
  };

  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const initials = settings.coordinatorName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');

  const isConnected = persistence.status === 'connected';
  const isLoading = persistence.status === 'loading';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0B1736] text-slate-200">
      <div>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <button
            type="button"
            onClick={() => {
              onSelectTab('dashboard');
              setMobileOpen(false);
            }}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-900/40">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display block text-lg font-bold tracking-tight text-white">
                ClassRescue
              </span>
              <span className="block text-[11px] font-medium text-blue-200/80">
                Timetable Recovery AI
              </span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1 px-3 py-5" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-950/50'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? 'text-white' : 'text-blue-300/80'
                    }`}
                  />
                  {item.label}
                </span>
                {item.id === 'notifications' && unreadNotifications > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-blue-500/25 text-blue-200'
                    }`}
                  >
                    {unreadNotifications}
                  </span>
                )}
                {item.id === 'history' && disruptionsCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {disruptionsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-white/10 p-4">
        <button
          type="button"
          onClick={() => {
            onSelectTab('settings');
            setMobileOpen(false);
          }}
          className={`w-full rounded-xl border px-3.5 py-3 text-left text-xs transition ${
            isConnected
              ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
              : isLoading
                ? 'border-blue-400/25 bg-blue-500/10 text-blue-200'
                : 'border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/15'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            <Database className="h-3.5 w-3.5 shrink-0" />
            <span>
              {isConnected
                ? 'Supabase Connected'
                : isLoading
                  ? 'Connecting to Supabase...'
                  : 'Demo Mode (Local)'}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed opacity-85">
            {isConnected
              ? 'All timetable, teacher, room & alert changes persist live.'
              : isLoading
                ? 'Checking Supabase tables...'
                : 'App works live now. Run schema.sql in Settings to sync to Supabase.'}
          </p>
        </button>

        <button
          type="button"
          onClick={onResetAll}
          disabled={isResetting}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw
            className={`h-3.5 w-3.5 ${isResetting ? 'animate-spin' : ''}`}
          />
          Reset Sample Data
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] shrink-0 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2.5 lg:hidden">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B1736] text-white">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <span className="font-display text-base font-bold text-slate-900">
                  ClassRescue
                </span>
              </div>
              <div className="hidden items-center gap-2.5 lg:flex">
                <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-700/15">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-500 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-600" />
                  </span>
                  AI Timetable Assistant
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {settings.departmentName}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-5">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold text-slate-800">
                  {todayFormatted}
                </p>
                <p className="text-[11px] text-slate-500">
                  {isConnected
                    ? `Supabase Live${persistence.lastSyncedAt ? ` · ${new Date(persistence.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}`
                    : isLoading
                      ? 'Connecting...'
                      : 'Demo Mode · Local'}
                </p>
              </div>

              <div className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50/80 py-1 pl-1.5 pr-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B1736] text-xs font-bold text-white">
                  {initials || 'TC'}
                </div>
                <div className="hidden text-left md:block">
                  <p className="text-xs font-semibold leading-tight text-slate-900">
                    {settings.coordinatorName}
                  </p>
                  <p className="text-[11px] leading-tight text-slate-500">
                    Timetable Coordinator
                  </p>
                </div>
              </div>
            </div>
          </div>

          {(persistence.status === 'setup_required' ||
            persistence.status === 'error') && (
            <div className="border-t border-amber-200 bg-amber-50/90 px-4 py-2 text-xs text-amber-900 sm:px-6 lg:px-8">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    <strong>Demo Mode (Local Session):</strong>{' '}
                    Supabase tables are not created in <code>{projectRefMatch?.[1] ?? 'your project'}</code> yet. Run the SQL once to store all data in Supabase.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopySqlFromBanner}
                    className="inline-flex items-center gap-1 rounded-md bg-amber-900/10 px-2.5 py-1 font-semibold text-amber-950 transition hover:bg-amber-900/20"
                  >
                    {copiedBannerSql ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-700" />
                        SQL Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        1. Copy SQL
                      </>
                    )}
                  </button>
                  <a
                    href={sqlEditorUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md bg-amber-900/10 px-2.5 py-1 font-semibold text-amber-950 transition hover:bg-amber-900/20"
                  >
                    2. Open SQL Editor
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={onReconnectSupabase}
                    className="inline-flex items-center gap-1 rounded-md bg-amber-900 px-2.5 py-1 font-semibold text-white transition hover:bg-amber-800"
                  >
                    <RefreshCw className="h-3 w-3" />
                    3. Verify &amp; Connect
                  </button>
                </div>
              </div>
            </div>
          )}
        </header>

        {toast && (
          <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-xs ${
                toast.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              <div className="flex items-center gap-2">
                {toast.kind === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
                <span>{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={onDismissToast}
                className="rounded p-1 opacity-70 hover:opacity-100"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
