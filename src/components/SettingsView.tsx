import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sliders,
  Trash2,
} from 'lucide-react';
import schemaSql from '../../supabase/schema.sql?raw';
import { computeLiveFreePeriods } from '../engine/scheduler';
import { formatSlots } from '../engine/timeUtils';
import { getSupabaseMaskedUrl } from '../services/supabaseClient';
import {
  AppSettings,
  PersistenceState,
  ResourceItem,
  TimetableEntry,
} from '../types/timetable';

interface SettingsViewProps {
  settings: AppSettings;
  resources: ResourceItem[];
  timetable: TimetableEntry[];
  persistence: PersistenceState;
  onUpdateSettings: (next: AppSettings) => Promise<void>;
  onCreateResource: (resource: ResourceItem) => Promise<void>;
  onUpdateResource: (resource: ResourceItem, previousName: string) => Promise<void>;
  onDeleteResource: (resource: ResourceItem) => Promise<void>;
  onReconnectSupabase: () => Promise<void>;
  onResetAll: () => Promise<void>;
}

export function SettingsView({
  settings,
  resources,
  timetable,
  persistence,
  onUpdateSettings,
  onCreateResource,
  onUpdateResource,
  onDeleteResource,
  onReconnectSupabase,
  onResetAll,
}: SettingsViewProps) {
  const [copiedSql, setCopiedSql] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [showSql, setShowSql] = useState(persistence.status !== 'connected');
  const [savingSettings, setSavingSettings] = useState(false);

  const [coordName, setCoordName] = useState(settings.coordinatorName);
  const [deptName, setDeptName] = useState(settings.departmentName);

  useEffect(() => {
    setCoordName(settings.coordinatorName);
    setDeptName(settings.departmentName);
  }, [settings.coordinatorName, settings.departmentName]);

  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingResource, setEditingResource] = useState<ResourceItem | null>(
    null
  );
  const [resName, setResName] = useState('');
  const [resType, setResType] = useState<'faculty' | 'room'>('faculty');
  const [roomKind, setRoomKind] = useState<'classroom' | 'lab'>('lab');
  const [capacity, setCapacity] = useState(30);
  const [subjectsText, setSubjectsText] = useState('DSA, DBMS');
  const [secondaryText, setSecondaryText] = useState('');
  const [freeStart, setFreeStart] = useState('10:00');
  const [freeEnd, setFreeEnd] = useState('13:00');
  const [clearUnavailable, setClearUnavailable] = useState(false);
  const [savingResource, setSavingResource] = useState(false);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(schemaSql);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleReconnect = async () => {
    setReconnecting(true);
    await onReconnectSupabase();
    setReconnecting(false);
  };

  const startEditResource = (r: ResourceItem) => {
    setFormMode('edit');
    setEditingResource(r);
    setResName(r.name);
    setResType(r.type);
    setRoomKind(r.roomKind ?? 'classroom');
    setCapacity(r.capacity ?? (r.roomKind === 'lab' ? 30 : 60));
    setSubjectsText((r.subjects ?? []).join(', '));
    setSecondaryText((r.secondarySubjects ?? []).join(', '));
    setFreeStart(r.freePeriods[0]?.start ?? '10:00');
    setFreeEnd(r.freePeriods[0]?.end ?? '13:00');
    setClearUnavailable(false);
  };

  const resetResourceForm = () => {
    setFormMode('create');
    setEditingResource(null);
    setResName('');
    setSubjectsText('DSA, DBMS');
    setSecondaryText('');
    setFreeStart('10:00');
    setFreeEnd('13:00');
    setClearUnavailable(false);
  };

  const handleResourceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resName.trim() || freeStart >= freeEnd) return;
    setSavingResource(true);
    try {
      const parsedSubjects = subjectsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const parsedSecondary = secondaryText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (formMode === 'edit' && editingResource) {
        const updated: ResourceItem = {
          ...editingResource,
          name: resName.trim(),
          roomKind: editingResource.type === 'room' ? roomKind : undefined,
          capacity: editingResource.type === 'room' ? capacity : undefined,
          hasPcs:
            editingResource.type === 'room' ? roomKind === 'lab' : undefined,
          subjects: editingResource.type === 'faculty' ? parsedSubjects : [],
          secondarySubjects:
            editingResource.type === 'faculty' ? parsedSecondary : [],
          freePeriods: [{ start: freeStart, end: freeEnd }],
          unavailableWindows: clearUnavailable
            ? []
            : editingResource.unavailableWindows,
        };
        await onUpdateResource(updated, editingResource.name);
        resetResourceForm();
      } else {
        const prefix = resType === 'faculty' ? 'res-fac' : 'res-room';
        const slug = resName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '');
        const created: ResourceItem = {
          id: `${prefix}-${slug}-${Date.now().toString(36)}`,
          name: resName.trim(),
          type: resType,
          department: settings.departmentName,
          roomKind: resType === 'room' ? roomKind : undefined,
          capacity: resType === 'room' ? capacity : undefined,
          hasPcs: resType === 'room' ? roomKind === 'lab' : undefined,
          subjects: resType === 'faculty' ? parsedSubjects : [],
          secondarySubjects: resType === 'faculty' ? parsedSecondary : [],
          freePeriods: [{ start: freeStart, end: freeEnd }],
          unavailableWindows: [],
        };
        await onCreateResource(created);
        resetResourceForm();
      }
    } finally {
      setSavingResource(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onUpdateSettings({
        ...settings,
        coordinatorName: coordName.trim() || settings.coordinatorName,
        departmentName: deptName.trim() || settings.departmentName,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const isConnected = persistence.status === 'connected';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Settings &amp; Resource Management
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your Supabase database connection, scheduling rules, teachers, and rooms/labs.
        </p>
      </div>

      {/* Supabase Persistence Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                isConnected
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-amber-50 text-amber-600'
              }`}
            >
              <Database className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Supabase PostgreSQL Connection
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    isConnected
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                  }`}
                >
                  {isConnected ? 'Connected · Live DB' : 'Action Required'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Project URL:{' '}
                <code className="font-mono text-slate-700">
                  {getSupabaseMaskedUrl()}
                </code>
              </p>
              {persistence.errorMessage && (
                <p className="mt-1.5 text-xs text-rose-700">
                  {persistence.errorMessage}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowSql((v) => !v)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {showSql ? 'Hide SQL Schema' : 'View SQL Schema'}
            </button>
            <button
              type="button"
              onClick={handleReconnect}
              disabled={reconnecting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1736] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${reconnecting ? 'animate-spin' : ''}`}
              />
              Verify &amp; Refresh Sync
            </button>
          </div>
        </div>

        {showSql && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-950 p-4 text-slate-100">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                supabase/schema.sql — Execute in Supabase Dashboard → SQL Editor
              </span>
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/20"
              >
                {copiedSql ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied SQL!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy SQL Schema
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-60 overflow-auto text-[11px] leading-relaxed text-slate-300">
              {schemaSql}
            </pre>
          </div>
        )}
      </section>

      {/* Engine Rules & Add/Edit Teacher/Room */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-blue-600" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Engine Rules &amp; Coordinator Profile
            </h2>
          </div>

          <div className="mt-4 space-y-4">
            <label className="flex items-start justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <div>
                <span className="block text-sm font-semibold text-slate-900">
                  Strict Computer Lab Requirement
                </span>
                <span className="text-xs text-slate-500">
                  Lab sessions (e.g. DBMS Lab) only move to working Computer Labs, never theory classrooms.
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.strictLabRequirement}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    strictLabRequirement: e.target.checked,
                  })
                }
                className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
            </label>

            <label className="flex items-start justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <div>
                <span className="block text-sm font-semibold text-slate-900">
                  Strict Subject Qualification Match
                </span>
                <span className="text-xs text-slate-500">
                  Only assign substitute teachers qualified for that subject.
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.strictSubjectMatch}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    strictSubjectMatch: e.target.checked,
                  })
                }
                className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
            </label>

            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Coordinator Name
                  </label>
                  <input
                    type="text"
                    value={coordName}
                    onChange={(e) => setCoordName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Department
                  </label>
                  <input
                    type="text"
                    value={deptName}
                    onChange={(e) => setDeptName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="rounded-xl bg-[#0B1736] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingSettings ? 'Saving...' : 'Save Profile to Supabase'}
                </button>
                <button
                  type="button"
                  onClick={onResetAll}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Sample Data
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Add / Edit Teacher or Room Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-blue-600" />
              <h2 className="font-display text-base font-bold text-slate-900">
                {formMode === 'edit'
                  ? `Edit ${editingResource?.type === 'faculty' ? 'Teacher' : 'Room'}: ${editingResource?.name}`
                  : 'Add Teacher or Room to Supabase'}
              </h2>
            </div>
            {formMode === 'edit' && (
              <button
                type="button"
                onClick={resetResourceForm}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleResourceSubmit} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Category
                </label>
                <select
                  value={resType}
                  disabled={formMode === 'edit'}
                  onChange={(e) =>
                    setResType(e.target.value as 'faculty' | 'room')
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100"
                >
                  <option value="faculty">Teacher (`teachers` table)</option>
                  <option value="room">Room / Lab (`rooms` table)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Name
                </label>
                <input
                  type="text"
                  value={resName}
                  onChange={(e) => setResName(e.target.value)}
                  placeholder={resType === 'faculty' ? 'e.g. Verma' : 'e.g. Lab 3'}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  required
                />
              </div>
            </div>

            {resType === 'faculty' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Primary Subjects
                  </label>
                  <input
                    type="text"
                    value={subjectsText}
                    onChange={(e) => setSubjectsText(e.target.value)}
                    placeholder="DSA, DBMS"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Backup Subjects
                  </label>
                  <input
                    type="text"
                    value={secondaryText}
                    onChange={(e) => setSecondaryText(e.target.value)}
                    placeholder="Maths"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Room Type
                  </label>
                  <select
                    value={roomKind}
                    onChange={(e) => {
                      const nextKind = e.target.value as 'classroom' | 'lab';
                      setRoomKind(nextKind);
                      setCapacity(nextKind === 'lab' ? 30 : 60);
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="lab">Computer Lab (with PCs)</option>
                    <option value="classroom">Theory Classroom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Capacity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value) || 30)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Free From
                </label>
                <input
                  type="time"
                  value={freeStart}
                  onChange={(e) => setFreeStart(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Free Until
                </label>
                <input
                  type="time"
                  value={freeEnd}
                  onChange={(e) => setFreeEnd(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {formMode === 'edit' &&
              editingResource &&
              editingResource.unavailableWindows.length > 0 && (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800">
                  <input
                    type="checkbox"
                    checked={clearUnavailable}
                    onChange={(e) => setClearUnavailable(e.target.checked)}
                    className="rounded border-amber-400 text-blue-600"
                  />
                  Clear active disruption unavailability windows ({editingResource.unavailableWindows.length})
                </label>
              )}

            <button
              type="submit"
              disabled={savingResource || freeStart >= freeEnd}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {savingResource
                ? 'Saving...'
                : formMode === 'edit'
                  ? 'Update in Supabase'
                  : 'Save to Supabase'}
            </button>
          </form>
        </section>
      </div>

      {/* Resource Directory Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Teachers &amp; Rooms Directory ({resources.length} records in Supabase)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Resource</th>
                <th className="px-4 py-3">Table / Category</th>
                <th className="px-4 py-3">Subjects / Capacity</th>
                <th className="px-4 py-3">Base Free Periods</th>
                <th className="px-4 py-3">Live Remaining Free</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {resources.map((r) => {
                const live = computeLiveFreePeriods(r, timetable);
                const isScheduled = timetable.some((t) =>
                  r.type === 'faculty'
                    ? t.faculty === r.name
                    : t.room === r.name
                );
                return (
                  <tr key={r.id}>
                    <td className="px-5 py-3 font-semibold text-slate-900">
                      {r.name}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.type === 'faculty'
                        ? 'Teacher (teachers)'
                        : r.roomKind === 'lab'
                          ? 'Computer Lab (rooms)'
                          : 'Classroom (rooms)'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.type === 'faculty'
                        ? [
                            ...(r.subjects ?? []),
                            ...(r.secondarySubjects ?? []).map(
                              (s) => `${s} (backup)`
                            ),
                          ].join(', ') || 'General'
                        : `Capacity ${r.capacity ?? 60}${r.hasPcs ? ' · PCs' : ''}`}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-xs text-slate-600">
                      {formatSlots(r.freePeriods)}
                    </td>
                    <td className="px-4 py-3">
                      {live.length > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          {formatSlots(live)}
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                          {r.unavailableWindows.length > 0
                            ? `Disrupted (${r.unavailableWindows[0].reason})`
                            : 'Fully Scheduled'}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditResource(r)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                          title={`Edit ${r.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isScheduled}
                          onClick={() => onDeleteResource(r)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-30"
                          title={
                            isScheduled
                              ? 'Reassign or delete scheduled lectures first'
                              : `Delete ${r.name}`
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
