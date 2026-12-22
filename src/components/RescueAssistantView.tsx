import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { QUICK_DISRUPTION_EXAMPLES } from '../data/initialData';
import { formatTimeRange } from '../engine/timeUtils';
import { DisruptionRecord, StudentNotification } from '../types/timetable';
import { OutcomeBadge } from './StatusBadge';

interface RescueAssistantViewProps {
  activeDisruption: DisruptionRecord | null;
  notifications: StudentNotification[];
  onAnalyzeRescue: (prompt: string) => Promise<void>;
  onUpdateNotification: (notif: StudentNotification) => Promise<void>;
  isProcessing: boolean;
}

export function RescueAssistantView({
  activeDisruption,
  notifications,
  onAnalyzeRescue,
  onUpdateNotification,
  isProcessing,
}: RescueAssistantViewProps) {
  const [prompt, setPrompt] = useState('');
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isProcessing) return;
    await onAnalyzeRescue(prompt.trim());
    setPrompt('');
  };

  const linkedNotification = activeDisruption
    ? notifications.find((n) => n.disruptionId === activeDisruption.id)
    : null;

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleToggleSent = async (notif: StudentNotification) => {
    const nextStatus = notif.status === 'sent' ? 'draft' : 'sent';
    await onUpdateNotification({
      ...notif,
      status: nextStatus,
      sentAt: nextStatus === 'sent' ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Rescue Assistant
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Run natural-language disruptions sequentially against the live Supabase timetable and inspect every constraint check.
        </p>
      </div>

      {/* Prompt Console */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
          Disruption Prompt (Applies to Current Live Timetable)
        </label>
        <div className="mt-2.5 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe today's timetable problem... e.g. Patil sir is on leave after 11."
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            disabled={!prompt.trim() || isProcessing}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {isProcessing ? 'Analyzing...' : 'Analyze & Rescue'}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-500">
            Quick test:
          </span>
          {QUICK_DISRUPTION_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => onAnalyzeRescue(ex)}
              disabled={isProcessing}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
            >
              {ex}
            </button>
          ))}
        </div>
      </form>

      {!activeDisruption ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Cpu className="mx-auto h-10 w-10 text-blue-500" />
          <h2 className="font-display mt-3 text-lg font-bold text-slate-900">
            Ready to Analyze Disruptions
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Submit any natural-language disruption above to view parsed intent, candidate eligibility scoring, clash verification proofs, and generated student notifications.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <OutcomeBadge outcome={activeDisruption.outcome} />
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    Parse Confidence: {activeDisruption.parsed.confidence.toUpperCase()}
                  </span>
                </div>
                <h2 className="font-display mt-2 text-lg font-bold text-slate-900">
                  &ldquo;{activeDisruption.prompt}&rdquo;
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {activeDisruption.summary}
                </p>
              </div>
              <span className="text-xs text-slate-400">
                {new Date(activeDisruption.createdAt).toLocaleString()}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-4 sm:grid-cols-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Identified Target(s)
                </span>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {activeDisruption.parsed.targets.length > 0
                    ? activeDisruption.parsed.targets
                        .map((t) => `${t.entityName} (${t.entityType})`)
                        .join(', ')
                    : 'None detected'}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Disrupted Window
                </span>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {activeDisruption.parsed.timeWindow.label}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Extracted Reason
                </span>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {activeDisruption.parsed.reason}
                </p>
              </div>
            </div>
          </div>

          {activeDisruption.resolutions.map((res) => (
            <div
              key={res.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                    Affected Class · {res.className} ·{' '}
                    {formatTimeRange(res.startTime, res.endTime)}
                  </span>
                  <h3 className="font-display mt-1 text-base font-bold text-slate-900">
                    {res.subject} — {res.disruptedTarget} unavailable
                  </h3>
                </div>
                {res.resolved ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                    <CheckCircle2 className="h-4 w-4" />
                    Replaced with {res.replacementName}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 ring-1 ring-rose-200">
                    <ShieldAlert className="h-4 w-4" />
                    No Valid Solution Exists
                  </span>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3.5 text-sm">
                <span className="font-semibold text-slate-500">Timetable Diff:</span>
                {res.disruptionType === 'faculty' ? (
                  <div className="flex items-center gap-2 font-semibold">
                    <span className="rounded-md bg-rose-100 px-2 py-0.5 text-rose-700 line-through">
                      Faculty: {res.beforeFaculty}
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                    <span
                      className={`rounded-md px-2 py-0.5 ${
                        res.resolved
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {res.resolved
                        ? `Faculty: ${res.afterFaculty}`
                        : 'No Replacement Available'}
                    </span>
                    <span className="text-xs text-slate-500">
                      in Room {res.afterRoom}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 font-semibold">
                    <span className="rounded-md bg-rose-100 px-2 py-0.5 text-rose-700 line-through">
                      Room: {res.beforeRoom}
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                    <span
                      className={`rounded-md px-2 py-0.5 ${
                        res.resolved
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {res.resolved
                        ? `Room: ${res.afterRoom}`
                        : 'No Replacement Lab/Room'}
                    </span>
                    <span className="text-xs text-slate-500">
                      with Faculty {res.afterFaculty}
                    </span>
                  </div>
                )}
              </div>

              <p className="mt-3 text-sm text-slate-700">{res.explanation}</p>

              <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-2.5">Candidate</th>
                      <th className="px-4 py-2.5">Declared Free Periods</th>
                      <th className="px-4 py-2.5">Decision</th>
                      <th className="px-4 py-2.5">Deterministic Verification Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {res.candidates.map((c) => (
                      <tr
                        key={c.resourceName}
                        className={c.selected ? 'bg-emerald-50/40' : ''}
                      >
                        <td className="px-4 py-2.5 font-bold text-slate-900">
                          {c.resourceName}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-slate-600">
                          {c.freePeriodsLabel}
                        </td>
                        <td className="px-4 py-2.5">
                          {c.selected ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Selected
                            </span>
                          ) : c.eligible ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                              Eligible Backup
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                              <XCircle className="h-3 w-3 text-rose-500" />
                              Rejected
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{c.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  Programmatic Clash Verification
                </h3>
              </div>
              <div className="mt-4 space-y-2.5">
                {activeDisruption.clashChecks.map((check) => (
                  <div
                    key={check.rule}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                      check.passed
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-rose-200 bg-rose-50/50'
                    }`}
                  >
                    {check.passed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div>
                      <p className="font-bold text-slate-900">{check.rule}</p>
                      <p className="mt-0.5 text-slate-600">{check.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-blue-600" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Student Notification
                  </h3>
                </div>
                {linkedNotification && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      linkedNotification.status === 'sent'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {linkedNotification.status}
                  </span>
                )}
              </div>

              {activeDisruption.notificationMessage ? (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-sm leading-relaxed text-slate-800">
                    {linkedNotification?.message ?? activeDisruption.notificationMessage}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          linkedNotification?.message ??
                            activeDisruption.notificationMessage
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copied to Clipboard
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Notification
                        </>
                      )}
                    </button>
                    {linkedNotification && (
                      <button
                        type="button"
                        onClick={() => handleToggleSent(linkedNotification)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition ${
                          linkedNotification.status === 'sent'
                            ? 'bg-slate-700 hover:bg-slate-800'
                            : 'bg-blue-600 hover:bg-blue-700'
                        }`}
                      >
                        <Send className="h-3.5 w-3.5" />
                        {linkedNotification.status === 'sent'
                          ? 'Sent (Mark Draft)'
                          : 'Mark as Sent to Students'}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No student notification needed for this event.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
