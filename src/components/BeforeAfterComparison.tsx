import { ArrowRight, CheckCircle2, GitCompare, ShieldAlert } from 'lucide-react';
import { formatTimeRange } from '../engine/timeUtils';
import { TimetableEntry } from '../types/timetable';
import { EntryStatusBadge } from './StatusBadge';

interface BeforeAfterComparisonProps {
  timetable: TimetableEntry[];
}

export function BeforeAfterComparison({ timetable }: BeforeAfterComparisonProps) {
  const modifiedEntries = timetable.filter(
    (entry) =>
      entry.status === 'repaired' ||
      entry.status === 'unresolvable' ||
      (entry.originalFaculty && entry.originalFaculty !== entry.faculty) ||
      (entry.originalRoom && entry.originalRoom !== entry.room)
  );

  if (modifiedEntries.length === 0) {
    return null;
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <GitCompare className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Before vs. After Schedule Comparison
            </h2>
            <p className="text-xs text-slate-500">
              Live diff showing original assignments compared with rescued Supabase assignments.
            </p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
          {modifiedEntries.filter((e) => e.status === 'repaired').length} Repaired ·{' '}
          {modifiedEntries.filter((e) => e.status === 'unresolvable').length} Needs Attention
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {modifiedEntries.map((entry) => {
          const beforeFaculty = entry.originalFaculty ?? entry.faculty;
          const beforeRoom = entry.originalRoom ?? entry.room;
          const facultyChanged = beforeFaculty !== entry.faculty;
          const roomChanged = beforeRoom !== entry.room;
          const isUnresolved = entry.status === 'unresolvable';

          return (
            <div
              key={entry.id}
              className={`rounded-xl border p-4 transition ${
                isUnresolved
                  ? 'border-rose-200 bg-rose-50/40'
                  : 'border-emerald-200 bg-emerald-50/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  {entry.className} · {formatTimeRange(entry.startTime, entry.endTime)}
                </span>
                <EntryStatusBadge status={entry.status} />
              </div>
              <p className="mt-1.5 text-sm font-bold text-slate-900">
                {entry.subject}
              </p>

              <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg bg-white p-2.5 text-xs ring-1 ring-slate-200/80">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Before
                  </span>
                  <span
                    className={`block font-semibold ${
                      facultyChanged ? 'line-through text-rose-600' : 'text-slate-700'
                    }`}
                  >
                    {beforeFaculty}
                  </span>
                  <span
                    className={`block text-[11px] ${
                      roomChanged ? 'line-through text-rose-600' : 'text-slate-500'
                    }`}
                  >
                    Room {beforeRoom}
                  </span>
                </div>

                <ArrowRight className="h-4 w-4 text-slate-400" />

                <div>
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    After
                  </span>
                  {isUnresolved ? (
                    <span className="inline-flex items-center gap-1 font-bold text-rose-700">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Manual Hold
                    </span>
                  ) : (
                    <>
                      <span
                        className={`flex items-center gap-1 font-bold ${
                          facultyChanged ? 'text-emerald-700' : 'text-slate-800'
                        }`}
                      >
                        {facultyChanged && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                        {entry.faculty}
                      </span>
                      <span
                        className={`block text-[11px] font-semibold ${
                          roomChanged ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        Room {entry.room}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {entry.repairReason && (
                <p className="mt-2.5 text-[11px] leading-relaxed text-slate-600">
                  {entry.repairReason}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
