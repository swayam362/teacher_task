import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Layers,
  MapPin,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import { QUICK_DISRUPTION_EXAMPLES } from '../data/initialData';
import { computeLiveFreePeriods } from '../engine/scheduler';
import { formatSlots, formatTimeRange } from '../engine/timeUtils';
import {
  DisruptionRecord,
  ResourceItem,
  TimetableEntry,
} from '../types/timetable';
import { BeforeAfterComparison } from './BeforeAfterComparison';
import { NavTab } from './Layout';
import { EntryStatusBadge, OutcomeBadge } from './StatusBadge';

interface DashboardViewProps {
  timetable: TimetableEntry[];
  resources: ResourceItem[];
  disruptions: DisruptionRecord[];
  latestDisruption: DisruptionRecord | null;
  onAnalyzeRescue: (prompt: string) => Promise<void>;
  onRunOneClickDemo: () => Promise<void>;
  onResetSchedule: () => Promise<void>;
  demoProgress: string | null;
  isProcessing: boolean;
  onNavigate: (tab: NavTab) => void;
}

export function DashboardView({
  timetable,
  resources,
  disruptions,
  latestDisruption,
  onAnalyzeRescue,
  onRunOneClickDemo,
  onResetSchedule,
  demoProgress,
  isProcessing,
  onNavigate,
}: DashboardViewProps) {
  const [prompt, setPrompt] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const totalClasses = timetable.length;
  const repairedCount = timetable.filter((e) => e.status === 'repaired').length;
  const unresolvableCount = timetable.filter(
    (e) => e.status === 'unresolvable'
  ).length;
  const affectedCount = repairedCount + unresolvableCount;
  const activeBatches = Array.from(
    new Set(timetable.map((t) => t.className))
  ).sort();
  const continuityPercent =
    totalClasses === 0
      ? 100
      : Math.round(((totalClasses - unresolvableCount) / totalClasses) * 100);

  const facultyResources = resources.filter((r) => r.type === 'faculty');
  const roomResources = resources.filter((r) => r.type === 'room');

  const availableResourcesCount = resources.filter(
    (r) => computeLiveFreePeriods(r, timetable).length > 0
  ).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isProcessing) return;
    await onAnalyzeRescue(prompt.trim());
  };

  const handleQuickPrompt = async (example: string) => {
    setPrompt(example);
    if (!isProcessing) {
      await onAnalyzeRescue(example);
    }
  };

  const handleCopyNotification = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Operations Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Describe faculty absences or room breakdowns in plain English to detect affected lectures, resolve clashes, and persist updates live to Supabase.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRunOneClickDemo}
            disabled={isProcessing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {demoProgress ?? '1-Click 3-Disruption Demo'}
          </button>
          {(repairedCount > 0 || unresolvableCount > 0 || disruptions.length > 0) && (
            <button
              type="button"
              onClick={onResetSchedule}
              disabled={isProcessing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Schedule
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('timetable')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-blue-300 hover:text-blue-700"
          >
            View Full Timetable
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Scheduled Classes
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <CalendarCheck className="h-5 w-5" />
            </div>
          </div>
          <p className="font-display mt-3 text-3xl font-bold tabular-nums text-slate-900">
            {totalClasses}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeBatches.length > 0
              ? `Batches: ${activeBatches.join(', ')}`
              : 'No classes scheduled yet'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Affected Classes
            </span>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                unresolvableCount > 0
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-amber-50 text-amber-600'
              }`}
            >
              <AlertCircle className="h-5 w-5" />
            </div>
          </div>
          <p className="font-display mt-3 text-3xl font-bold tabular-nums text-slate-900">
            {affectedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {unresolvableCount > 0
              ? `${unresolvableCount} awaiting manual resolution`
              : 'All impacted classes tracked cleanly'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Successful Repairs
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <p className="font-display text-3xl font-bold tabular-nums text-slate-900">
              {repairedCount}
            </p>
            <span className="text-xs font-bold text-emerald-700">
              {continuityPercent}% Continuity
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                unresolvableCount > 0 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${continuityPercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Available Resources
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="font-display mt-3 text-3xl font-bold tabular-nums text-slate-900">
            {availableResourcesCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {facultyResources.length} faculty · {roomResources.length} rooms/labs live
          </p>
        </div>
      </div>

      {/* Prominent Natural-Language Disruption Input */}
      <section className="overflow-hidden rounded-2xl border border-blue-200/80 bg-gradient-to-br from-[#0B1736] via-[#102252] to-[#173373] p-6 text-white shadow-lg shadow-blue-950/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/25 text-blue-200 ring-1 ring-white/15">
              <Wand2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Instant Disruption Recovery
              </h2>
              <p className="text-xs text-blue-200/90">
                Enter an unexpected change — ClassRescue checks clashes, updates Supabase, and drafts student alerts.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-blue-100 ring-1 ring-white/15">
            Sequential State Active
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe today's timetable problem... e.g. Patil sir is on leave after 11."
              className="flex-1 rounded-xl border border-white/20 bg-white px-4 py-3.5 text-sm font-medium text-slate-900 placeholder-slate-400 shadow-inner focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400/50"
            />
            <button
              type="submit"
              disabled={!prompt.trim() || isProcessing}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-500 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-blue-950/30 transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {demoProgress ? demoProgress : isProcessing ? 'Resolving...' : 'Analyze & Rescue'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-200/80">
              Try sample scenarios:
            </span>
            {QUICK_DISRUPTION_EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                disabled={isProcessing}
                onClick={() => handleQuickPrompt(example)}
                className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs text-blue-50 transition hover:bg-white/20 disabled:opacity-50"
              >
                {example}
              </button>
            ))}
          </div>
        </form>
      </section>

      {/* Latest Rescue Execution Result */}
      {latestDisruption && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <OutcomeBadge outcome={latestDisruption.outcome} />
                {latestDisruption.allClashesPassed && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Clash Check Passed ({latestDisruption.clashChecks.length}/
                    {latestDisruption.clashChecks.length})
                  </span>
                )}
              </div>
              <h3 className="font-display mt-2 text-base font-bold text-slate-900">
                &ldquo;{latestDisruption.prompt}&rdquo;
              </h3>
              <p className="mt-0.5 text-sm text-slate-600">
                {latestDisruption.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Inspect Reasoning Trace
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {latestDisruption.resolutions.length > 0 && (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {latestDisruption.resolutions.map((res) => (
                <div
                  key={res.id}
                  className={`rounded-xl border p-4 ${
                    res.resolved
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : 'border-rose-200 bg-rose-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-800">
                      {res.className} · {res.subject} (
                      {formatTimeRange(res.startTime, res.endTime)})
                    </span>
                    {res.resolved ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Updated
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Unresolvable
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                    {res.disruptionType === 'faculty' ? (
                      <>
                        <span className="line-through text-slate-400">
                          {res.beforeFaculty}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        <span
                          className={
                            res.resolved
                              ? 'font-bold text-emerald-700'
                              : 'font-bold text-rose-700'
                          }
                        >
                          {res.resolved ? res.afterFaculty : 'No Valid Faculty'}
                        </span>
                        <span className="text-xs text-slate-500">
                          (Room {res.afterRoom})
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="line-through text-slate-400">
                          {res.beforeRoom}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        <span
                          className={
                            res.resolved
                              ? 'font-bold text-emerald-700'
                              : 'font-bold text-rose-700'
                          }
                        >
                          {res.resolved ? res.afterRoom : 'No Valid Room'}
                        </span>
                        <span className="text-xs text-slate-500">
                          (Faculty: {res.afterFaculty})
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {res.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}

          {latestDisruption.notificationMessage && (
            <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/50 p-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  Generated Student Notification
                </p>
                <p className="mt-0.5 text-sm text-slate-800">
                  {latestDisruption.notificationMessage}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopyNotification(
                    latestDisruption.notificationMessage,
                    latestDisruption.id
                  )
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"
              >
                {copiedId === latestDisruption.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Notice
                  </>
                )}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Before vs After Schedule Comparison */}
      <BeforeAfterComparison timetable={timetable} />

      {/* Lower Split: Current Timetable Status + Available Resources & Recent Disruptions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-600" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Current Timetable Status
              </h2>
            </div>
            <span className="text-xs font-medium text-slate-500">
              Live Schedule ({timetable.length} entries)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Time</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Faculty</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {timetable.map((entry) => (
                  <tr
                    key={entry.id}
                    className={`transition-colors ${
                      entry.status === 'repaired'
                        ? 'bg-emerald-50/30'
                        : entry.status === 'unresolvable'
                          ? 'bg-rose-50/40'
                          : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <td className="whitespace-nowrap px-5 py-3.5 font-medium tabular-nums text-slate-900">
                      {formatTimeRange(entry.startTime, entry.endTime)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                        {entry.className}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-800">
                      {entry.subject}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {entry.originalFaculty &&
                          entry.originalFaculty !== entry.faculty && (
                            <span className="text-xs line-through text-slate-400">
                              {entry.originalFaculty}
                            </span>
                          )}
                        <span
                          className={
                            entry.originalFaculty &&
                            entry.originalFaculty !== entry.faculty
                              ? 'font-semibold text-emerald-700'
                              : 'text-slate-700'
                          }
                        >
                          {entry.faculty}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {entry.originalRoom && entry.originalRoom !== entry.room && (
                          <span className="text-xs line-through text-slate-400">
                            {entry.originalRoom}
                          </span>
                        )}
                        <span
                          className={
                            entry.originalRoom && entry.originalRoom !== entry.room
                              ? 'font-semibold text-emerald-700'
                              : 'text-slate-700'
                          }
                        >
                          {entry.room}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <EntryStatusBadge status={entry.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-blue-600" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Live Free Resources
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                Manage
              </button>
            </div>
            <div className="mt-4 space-y-2.5">
              {resources.map((res) => {
                const liveFree = computeLiveFreePeriods(res, timetable);
                const hasUnavail = res.unavailableWindows.length > 0;
                return (
                  <div
                    key={res.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      {res.type === 'faculty' ? (
                        <Users className="h-3.5 w-3.5 text-indigo-600" />
                      ) : (
                        <MapPin className="h-3.5 w-3.5 text-blue-600" />
                      )}
                      <div>
                        <span className="font-semibold text-slate-800">
                          {res.name}
                        </span>
                        <span className="ml-1.5 text-[11px] text-slate-400">
                          {res.type === 'faculty'
                            ? res.subjects?.slice(0, 2).join(', ')
                            : res.roomKind === 'lab'
                              ? 'Computer Lab'
                              : 'Classroom'}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      {liveFree.length > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-semibold tabular-nums text-emerald-700">
                          {formatSlots(liveFree)}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 font-semibold ${
                            hasUnavail
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-slate-200/70 text-slate-600'
                          }`}
                        >
                          {hasUnavail ? 'Unavailable' : 'Fully Booked'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Recent Disruptions
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                View all
              </button>
            </div>
            {disruptions.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                No disruptions logged yet. Try the 1-Click Demo button or enter a scenario above.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {disruptions.slice(0, 4).map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <OutcomeBadge outcome={d.outcome} />
                      <span className="text-[11px] tabular-nums text-slate-400">
                        {new Date(d.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold text-slate-800">
                      {d.prompt}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {d.summary}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
