import { useState } from 'react';
import { ArrowRight, Database, Eye, History, Trash2 } from 'lucide-react';
import { formatTimeRange } from '../engine/timeUtils';
import { DisruptionOutcome, DisruptionRecord } from '../types/timetable';
import { OutcomeBadge } from './StatusBadge';

interface HistoryViewProps {
  disruptions: DisruptionRecord[];
  isSupabaseConnected: boolean;
  onInspectDisruption: (record: DisruptionRecord) => void;
  onDeleteDisruption: (id: string) => Promise<void>;
}

export function HistoryView({
  disruptions,
  isSupabaseConnected,
  onInspectDisruption,
  onDeleteDisruption,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<'all' | DisruptionOutcome>('all');

  const filtered = disruptions.filter((d) =>
    filter === 'all' ? true : d.outcome === filter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Disruption History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Relational audit log of disruptions and timetable changes{' '}
            {isSupabaseConnected
              ? 'fetched directly from Supabase.'
              : 'tracked in local Demo Mode.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', 'rescued', 'partial', 'unresolvable', 'no_impact'] as const).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  filter === key
                    ? 'bg-[#0B1736] text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {key === 'no_impact' ? 'No Impact' : key}
              </button>
            )
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <History className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="font-display mt-3 text-base font-bold text-slate-900">
            No Disruptions Logged Yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Every disruption analyzed from the Dashboard or Rescue Assistant appears here with its full audit trace.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-200"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <OutcomeBadge outcome={item.outcome} />
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        isSupabaseConnected
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      <Database className="h-3 w-3" />
                      {isSupabaseConnected
                        ? 'Supabase Synced'
                        : 'Demo Mode (Local)'}
                    </span>
                    <span className="text-xs text-slate-400">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h3 className="font-display mt-2 text-base font-bold text-slate-900">
                    &ldquo;{item.prompt}&rdquo;
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-600">{item.summary}</p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onInspectDisruption(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect Trace
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDisruption(item.id)}
                    className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                    title="Delete disruption log"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {item.resolutions.length > 0 && (
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {item.resolutions.map((res) => (
                    <div
                      key={res.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
                    >
                      <div className="font-bold text-slate-800">
                        {res.className} · {res.subject} (
                        {formatTimeRange(res.startTime, res.endTime)})
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 font-semibold">
                        <span className="line-through text-slate-400">
                          {res.disruptionType === 'faculty'
                            ? res.beforeFaculty
                            : res.beforeRoom}
                        </span>
                        <ArrowRight className="h-3 w-3 text-slate-400" />
                        <span
                          className={
                            res.resolved ? 'text-emerald-700' : 'text-rose-700'
                          }
                        >
                          {res.resolved
                            ? res.disruptionType === 'faculty'
                              ? res.afterFaculty
                              : res.afterRoom
                            : 'No Valid Solution'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
