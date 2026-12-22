import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Grid,
  List,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { validateTimetable } from '../engine/scheduler';
import { formatTimeRange, intervalsOverlap } from '../engine/timeUtils';
import { EntryStatus, ResourceItem, TimetableEntry } from '../types/timetable';
import { EntryStatusBadge } from './StatusBadge';

interface TimetableViewProps {
  timetable: TimetableEntry[];
  resources: ResourceItem[];
  onAddEntry: (entry: TimetableEntry) => Promise<void>;
  onUpdateEntry: (entry: TimetableEntry) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onResetTimetable: () => Promise<void>;
}

export function TimetableView({
  timetable,
  resources,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onResetTimetable,
}: TimetableViewProps) {
  const [viewMode, setViewMode] = useState<'table' | 'matrix'>('table');
  const [statusFilter, setStatusFilter] = useState<'all' | EntryStatus>('all');
  const [classFilter, setClassFilter] = useState<string>('all');

  const [formMode, setFormMode] = useState<'closed' | 'add' | 'edit'>('closed');
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const facultyList = useMemo(
    () => resources.filter((r) => r.type === 'faculty'),
    [resources]
  );
  const roomList = useMemo(
    () => resources.filter((r) => r.type === 'room'),
    [resources]
  );

  const [startTime, setStartTime] = useState('12:00');
  const [endTime, setEndTime] = useState('13:00');
  const [className, setClassName] = useState('SY-A');
  const [subject, setSubject] = useState('OS');
  const [faculty, setFaculty] = useState('Deshmukh');
  const [room, setRoom] = useState('303');
  const [requiresLab, setRequiresLab] = useState(false);
  const [status, setStatus] = useState<EntryStatus>('scheduled');

  const validation = useMemo(
    () => validateTimetable(timetable, resources),
    [timetable, resources]
  );

  const classes = useMemo(
    () => Array.from(new Set(timetable.map((t) => t.className))).sort(),
    [timetable]
  );

  const timeSlots = useMemo(() => {
    const unique = new Map<string, { start: string; end: string }>();
    for (const e of timetable) {
      const key = `${e.startTime}-${e.endTime}`;
      if (!unique.has(key)) {
        unique.set(key, { start: e.startTime, end: e.endTime });
      }
    }
    return Array.from(unique.values()).sort((a, b) =>
      a.start.localeCompare(b.start)
    );
  }, [timetable]);

  const filtered = useMemo(() => {
    return [...timetable]
      .filter((e) => (statusFilter === 'all' ? true : e.status === statusFilter))
      .filter((e) => (classFilter === 'all' ? true : e.className === classFilter))
      .sort((a, b) =>
        a.startTime === b.startTime
          ? a.className.localeCompare(b.className)
          : a.startTime.localeCompare(b.startTime)
      );
  }, [timetable, statusFilter, classFilter]);

  const liveFormClash = useMemo(() => {
    if (formMode === 'closed' || startTime >= endTime) return null;
    for (const other of timetable) {
      if (editingEntry && other.id === editingEntry.id) continue;
      if (!intervalsOverlap(startTime, endTime, other.startTime, other.endTime)) {
        continue;
      }
      if (other.faculty === faculty) {
        return `${faculty} already has ${other.className} ${other.subject} (${other.startTime}–${other.endTime}).`;
      }
      if (other.room === room) {
        return `Room ${room} is already occupied by ${other.className} (${other.startTime}–${other.endTime}).`;
      }
      if (other.className === className.trim()) {
        return `${className.trim()} already has ${other.subject} (${other.startTime}–${other.endTime}).`;
      }
    }
    return null;
  }, [formMode, startTime, endTime, timetable, editingEntry, faculty, room, className]);

  const openAddForm = () => {
    setEditingEntry(null);
    setStartTime('12:00');
    setEndTime('13:00');
    setClassName('SY-A');
    setSubject('OS');
    setFaculty(facultyList[0]?.name ?? 'Deshmukh');
    setRoom(roomList[0]?.name ?? '303');
    setRequiresLab(false);
    setStatus('scheduled');
    setFormMode('add');
  };

  const openEditForm = (entry: TimetableEntry) => {
    setEditingEntry(entry);
    setStartTime(entry.startTime);
    setEndTime(entry.endTime);
    setClassName(entry.className);
    setSubject(entry.subject);
    setFaculty(entry.faculty);
    setRoom(entry.room);
    setRequiresLab(entry.requiresLab);
    setStatus(entry.status);
    setFormMode('edit');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim() || !subject.trim() || startTime >= endTime || liveFormClash) {
      return;
    }
    setIsSaving(true);
    try {
      const teacherObj = facultyList.find((f) => f.name === faculty);
      const roomObj = roomList.find((r) => r.name === room);
      const now = new Date().toISOString();

      if (formMode === 'edit' && editingEntry) {
        await onUpdateEntry({
          ...editingEntry,
          startTime,
          endTime,
          className: className.trim(),
          subject: subject.trim(),
          teacherId: teacherObj?.id ?? editingEntry.teacherId,
          faculty,
          roomId: roomObj?.id ?? editingEntry.roomId,
          room,
          requiresLab,
          status,
          updatedAt: now,
        });
      } else {
        await onAddEntry({
          id: `tt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          startTime,
          endTime,
          className: className.trim(),
          subject: subject.trim(),
          teacherId: teacherObj?.id ?? null,
          faculty,
          roomId: roomObj?.id ?? null,
          room,
          requiresLab,
          status,
          originalFaculty: null,
          originalRoom: null,
          repairReason: null,
          lastDisruptionId: null,
          createdAt: now,
          updatedAt: now,
        });
      }
      setFormMode('closed');
      setEditingEntry(null);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Today&apos;s Timetable
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Add, edit, or remove scheduled lectures directly in Supabase with live clash prevention.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Lecture
          </button>
          <button
            type="button"
            onClick={onResetTimetable}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Initial 4 Classes
          </button>
        </div>
      </div>

      {/* Programmatic Clash Audit Strip */}
      <div
        className={`rounded-2xl border p-4 ${
          validation.allPassed
            ? 'border-emerald-200 bg-emerald-50/50'
            : 'border-rose-200 bg-rose-50/60'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {validation.allPassed ? (
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-rose-600" />
            )}
            <span className="text-sm font-bold text-slate-900">
              {validation.allPassed
                ? 'Programmatic Clash Audit Passed — 0 Schedule Clashes'
                : 'Schedule Invariant Warning Detected'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {validation.checks.map((check) => (
              <span
                key={check.rule}
                title={check.detail}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                  check.passed
                    ? 'bg-white text-emerald-700 ring-1 ring-emerald-200'
                    : 'bg-white text-rose-700 ring-1 ring-rose-200'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {check.rule}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Add / Edit Entry Form */}
      {formMode !== 'closed' && (
        <form
          onSubmit={handleFormSubmit}
          className="rounded-2xl border border-blue-200 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900">
              {formMode === 'edit' ? 'Edit Scheduled Lecture' : 'Add New Scheduled Lecture'}
            </h2>
            {editingEntry && (
              <span className="text-xs text-slate-500">ID: {editingEntry.id}</span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-7">
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Start Time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                End Time
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Class
              </label>
              <input
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="SY-A"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="OS"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Faculty
              </label>
              <select
                value={faculty}
                onChange={(e) => setFaculty(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {facultyList.map((f) => (
                  <option key={f.id} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Room / Lab
              </label>
              <select
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {roomList.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as EntryStatus)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="scheduled">Scheduled</option>
                <option value="repaired">Repaired</option>
                <option value="affected">Affected</option>
                <option value="unresolvable">Unresolvable</option>
              </select>
            </div>
          </div>

          {startTime >= endTime && (
            <p className="mt-3 text-xs font-semibold text-rose-600">
              End time must be after start time.
            </p>
          )}
          {liveFormClash && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Clash Prevented: {liveFormClash}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={requiresLab}
                onChange={(e) => setRequiresLab(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Requires Computer Lab (PCs)
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setFormMode('closed');
                  setEditingEntry(null);
                }}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || startTime >= endTime || Boolean(liveFormClash)}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving
                  ? 'Saving to Supabase...'
                  : formMode === 'edit'
                    ? 'Update Lecture'
                    : 'Save to Supabase'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Status:</span>
          {(['all', 'scheduled', 'repaired', 'unresolvable'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition ${
                  statusFilter === st
                    ? 'bg-[#0B1736] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st === 'unresolvable' ? 'Needs Attention' : st}
              </button>
            )
          )}
          <span className="ml-2 text-xs font-semibold text-slate-500">Batch:</span>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
              viewMode === 'table'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('matrix')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
              viewMode === 'matrix'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            Batch Matrix
          </button>
        </div>
      </div>

      {viewMode === 'table' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5">Time</th>
                  <th className="px-4 py-3.5">Class</th>
                  <th className="px-4 py-3.5">Subject</th>
                  <th className="px-4 py-3.5">Faculty</th>
                  <th className="px-4 py-3.5">Room</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Audit Note</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((entry) => (
                  <tr
                    key={entry.id}
                    className={
                      entry.status === 'repaired'
                        ? 'bg-emerald-50/25'
                        : entry.status === 'unresolvable'
                          ? 'bg-rose-50/35'
                          : 'hover:bg-slate-50/70'
                    }
                  >
                    <td className="whitespace-nowrap px-5 py-4 font-semibold tabular-nums text-slate-900">
                      {formatTimeRange(entry.startTime, entry.endTime)}
                    </td>
                    <td className="px-4 py-4">
                      <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                        {entry.className}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span className="font-semibold text-slate-900">
                        {entry.subject}
                      </span>
                      {entry.requiresLab && (
                        <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-blue-700">
                          Lab
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {entry.originalFaculty &&
                        entry.originalFaculty !== entry.faculty && (
                          <span className="mr-1.5 text-xs line-through text-slate-400">
                            {entry.originalFaculty}
                          </span>
                        )}
                      <span
                        className={
                          entry.originalFaculty &&
                          entry.originalFaculty !== entry.faculty
                            ? 'font-bold text-emerald-700'
                            : 'font-medium text-slate-700'
                        }
                      >
                        {entry.faculty}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      {entry.originalRoom && entry.originalRoom !== entry.room && (
                        <span className="mr-1.5 text-xs line-through text-slate-400">
                          {entry.originalRoom}
                        </span>
                      )}
                      <span
                        className={
                          entry.originalRoom && entry.originalRoom !== entry.room
                            ? 'font-bold text-emerald-700'
                            : 'font-medium text-slate-700'
                        }
                      >
                        {entry.room}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <EntryStatusBadge status={entry.status} />
                    </td>
                    <td className="max-w-xs px-4 py-4 text-xs text-slate-600">
                      {entry.repairReason ?? 'Original schedule intact'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(entry)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                          title="Edit lecture"
                          aria-label={`Edit ${entry.className} ${entry.subject}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                          title="Delete lecture"
                          aria-label={`Delete ${entry.className} ${entry.subject}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-10 text-center text-sm text-slate-500"
                    >
                      No timetable entries match the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="w-36 px-5 py-3.5">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-blue-600" />
                      Period
                    </span>
                  </th>
                  {classes.map((cls) => (
                    <th key={cls} className="px-5 py-3.5">
                      Batch {cls}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {timeSlots.map((slot) => (
                  <tr key={`${slot.start}-${slot.end}`}>
                    <td className="whitespace-nowrap px-5 py-4 align-top font-bold tabular-nums text-slate-900">
                      {formatTimeRange(slot.start, slot.end)}
                    </td>
                    {classes.map((cls) => {
                      const entry = timetable.find(
                        (t) =>
                          t.startTime === slot.start &&
                          t.endTime === slot.end &&
                          t.className === cls
                      );
                      if (!entry) {
                        return (
                          <td key={cls} className="px-5 py-4 align-top">
                            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-400">
                              Free Period
                            </div>
                          </td>
                        );
                      }
                      return (
                        <td key={cls} className="px-5 py-4 align-top">
                          <div
                            className={`rounded-xl border p-3.5 ${
                              entry.status === 'repaired'
                                ? 'border-emerald-200 bg-emerald-50/40'
                                : entry.status === 'unresolvable'
                                  ? 'border-rose-200 bg-rose-50/50'
                                  : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900">
                                {entry.subject}
                              </span>
                              <EntryStatusBadge status={entry.status} />
                            </div>
                            <p className="mt-2 text-xs text-slate-700">
                              <strong>Faculty:</strong>{' '}
                              {entry.originalFaculty &&
                              entry.originalFaculty !== entry.faculty ? (
                                <>
                                  <span className="line-through text-slate-400">
                                    {entry.originalFaculty}
                                  </span>{' '}
                                  <span className="font-bold text-emerald-700">
                                    {entry.faculty}
                                  </span>
                                </>
                              ) : (
                                entry.faculty
                              )}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-700">
                              <strong>Room:</strong>{' '}
                              {entry.originalRoom &&
                              entry.originalRoom !== entry.room ? (
                                <>
                                  <span className="line-through text-slate-400">
                                    {entry.originalRoom}
                                  </span>{' '}
                                  <span className="font-bold text-emerald-700">
                                    {entry.room}
                                  </span>
                                </>
                              ) : (
                                entry.room
                              )}
                            </p>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
