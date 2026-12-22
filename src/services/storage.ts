import { SupabaseClient } from '@supabase/supabase-js';
import {
  createInitialResources,
  createInitialTimetable,
  INITIAL_SETTINGS,
} from '../data/initialData';
import {
  AppSettings,
  DisruptionRecord,
  EntryResolution,
  PersistenceState,
  ResourceItem,
  StudentNotification,
  TimetableEntry,
} from '../types/timetable';
import { getSupabaseClient, hasSupabaseEnv } from './supabaseClient';

export interface SupabaseWorkspaceData {
  timetable: TimetableEntry[];
  resources: ResourceItem[];
  disruptions: DisruptionRecord[];
  notifications: StudentNotification[];
  settings: AppSettings;
  persistence: PersistenceState;
}

function getClientOrThrow(customClient?: SupabaseClient | null): SupabaseClient {
  if (customClient) return customClient;
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Supabase environment variables (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY) are missing.'
    );
  }
  return client;
}

function assertNoError(
  error: { code?: string; message: string } | null | undefined,
  context: string
): void {
  if (!error) return;
  const err = new Error(`${context}: ${error.message}`);
  (err as Error & { code?: string }).code = error.code;
  throw err;
}

export function toDbTeacherRow(r: ResourceItem) {
  return {
    id: r.id,
    name: r.name,
    department: r.department ?? 'Computer Engineering',
    subjects: r.subjects ?? [],
    secondary_subjects: r.secondarySubjects ?? [],
    free_periods: r.freePeriods,
    unavailable_windows: r.unavailableWindows,
    updated_at: new Date().toISOString(),
  };
}

export function fromDbTeacherRow(row: Record<string, unknown>): ResourceItem {
  return {
    id: String(row.id),
    name: String(row.name),
    type: 'faculty',
    department: String(row.department ?? 'Computer Engineering'),
    subjects: Array.isArray(row.subjects) ? (row.subjects as string[]) : [],
    secondarySubjects: Array.isArray(row.secondary_subjects)
      ? (row.secondary_subjects as string[])
      : [],
    freePeriods: Array.isArray(row.free_periods)
      ? (row.free_periods as ResourceItem['freePeriods'])
      : [],
    unavailableWindows: Array.isArray(row.unavailable_windows)
      ? (row.unavailable_windows as ResourceItem['unavailableWindows'])
      : [],
  };
}

export function toDbRoomRow(r: ResourceItem) {
  return {
    id: r.id,
    name: r.name,
    room_kind: r.roomKind ?? 'classroom',
    capacity: r.capacity ?? (r.roomKind === 'lab' ? 30 : 60),
    has_pcs: r.hasPcs ?? r.roomKind === 'lab',
    free_periods: r.freePeriods,
    unavailable_windows: r.unavailableWindows,
    updated_at: new Date().toISOString(),
  };
}

export function fromDbRoomRow(row: Record<string, unknown>): ResourceItem {
  const kind = (row.room_kind as ResourceItem['roomKind']) ?? 'classroom';
  return {
    id: String(row.id),
    name: String(row.name),
    type: 'room',
    roomKind: kind,
    capacity: typeof row.capacity === 'number' ? row.capacity : 60,
    hasPcs:
      row.has_pcs === undefined ? kind === 'lab' : Boolean(row.has_pcs),
    freePeriods: Array.isArray(row.free_periods)
      ? (row.free_periods as ResourceItem['freePeriods'])
      : [],
    unavailableWindows: Array.isArray(row.unavailable_windows)
      ? (row.unavailable_windows as ResourceItem['unavailableWindows'])
      : [],
  };
}

export function toDbTimetableRow(e: TimetableEntry) {
  return {
    id: e.id,
    start_time: e.startTime,
    end_time: e.endTime,
    class_name: e.className,
    subject: e.subject,
    teacher_id: e.teacherId,
    faculty: e.faculty,
    room_id: e.roomId,
    room: e.room,
    requires_lab: e.requiresLab,
    status: e.status,
    original_faculty: e.originalFaculty,
    original_room: e.originalRoom,
    repair_reason: e.repairReason,
    last_disruption_id: e.lastDisruptionId,
    updated_at: e.updatedAt,
  };
}

export function fromDbTimetableRow(row: Record<string, unknown>): TimetableEntry {
  return {
    id: String(row.id),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    className: String(row.class_name),
    subject: String(row.subject),
    teacherId: (row.teacher_id as string | null) ?? null,
    faculty: String(row.faculty),
    roomId: (row.room_id as string | null) ?? null,
    room: String(row.room),
    requiresLab: Boolean(row.requires_lab),
    status: (row.status as TimetableEntry['status']) || 'scheduled',
    originalFaculty: (row.original_faculty as string | null) ?? null,
    originalRoom: (row.original_room as string | null) ?? null,
    repairReason: (row.repair_reason as string | null) ?? null,
    lastDisruptionId: (row.last_disruption_id as string | null) ?? null,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export function toDbDisruptionRow(d: DisruptionRecord) {
  return {
    id: d.id,
    prompt: d.prompt,
    parsed: d.parsed,
    outcome: d.outcome,
    summary: d.summary,
    clash_checks: d.clashChecks,
    all_clashes_passed: d.allClashesPassed,
    target_classes: d.targetClasses,
    created_at: d.createdAt,
  };
}

export function toDbTimetableChangeRow(c: EntryResolution) {
  return {
    id: c.id,
    disruption_id: c.disruptionId,
    timetable_entry_id: c.entryId,
    class_name: c.className,
    subject: c.subject,
    start_time: c.startTime,
    end_time: c.endTime,
    disruption_type: c.disruptionType,
    disrupted_target: c.disruptedTarget,
    before_faculty: c.beforeFaculty,
    before_room: c.beforeRoom,
    after_faculty: c.afterFaculty,
    after_room: c.afterRoom,
    replacement_name: c.replacementName ?? null,
    resolved: c.resolved,
    explanation: c.explanation,
    candidates: c.candidates,
    created_at: c.createdAt,
  };
}

export function fromDbTimetableChangeRow(
  row: Record<string, unknown>
): EntryResolution {
  return {
    id: String(row.id),
    disruptionId: String(row.disruption_id),
    entryId: String(row.timetable_entry_id),
    className: String(row.class_name),
    subject: String(row.subject),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    disruptionType: row.disruption_type as EntryResolution['disruptionType'],
    disruptedTarget: String(row.disrupted_target),
    beforeFaculty: String(row.before_faculty),
    beforeRoom: String(row.before_room),
    afterFaculty: String(row.after_faculty),
    afterRoom: String(row.after_room),
    replacementName: (row.replacement_name as string | null) ?? undefined,
    resolved: Boolean(row.resolved),
    explanation: String(row.explanation),
    candidates: Array.isArray(row.candidates)
      ? (row.candidates as EntryResolution['candidates'])
      : [],
    createdAt: String(row.created_at),
  };
}

export function toDbNotificationRow(n: StudentNotification) {
  return {
    id: n.id,
    disruption_id: n.disruptionId,
    target_classes: n.targetClasses,
    title: n.title,
    message: n.message,
    severity: n.severity,
    status: n.status,
    channel: n.channel,
    sent_at: n.sentAt ?? null,
    created_at: n.createdAt,
    updated_at: n.updatedAt ?? new Date().toISOString(),
  };
}

export function fromDbNotificationRow(
  row: Record<string, unknown>
): StudentNotification {
  return {
    id: String(row.id),
    disruptionId: (row.disruption_id as string | null) ?? null,
    targetClasses: Array.isArray(row.target_classes)
      ? (row.target_classes as string[])
      : [],
    title: String(row.title),
    message: String(row.message),
    severity: (row.severity as StudentNotification['severity']) || 'info',
    status: (row.status as StudentNotification['status']) || 'draft',
    channel:
      (row.channel as StudentNotification['channel']) || 'WhatsApp / SMS',
    sentAt: (row.sent_at as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function fromDbSettingsRow(
  row: Record<string, unknown> | null | undefined
): AppSettings {
  if (!row) return { ...INITIAL_SETTINGS };
  return {
    strictLabRequirement:
      row.strict_lab_requirement === undefined
        ? INITIAL_SETTINGS.strictLabRequirement
        : Boolean(row.strict_lab_requirement),
    strictSubjectMatch:
      row.strict_subject_match === undefined
        ? INITIAL_SETTINGS.strictSubjectMatch
        : Boolean(row.strict_subject_match),
    coordinatorName: String(
      row.coordinator_name || INITIAL_SETTINGS.coordinatorName
    ),
    departmentName: String(
      row.department_name || INITIAL_SETTINGS.departmentName
    ),
    collegeDayStart: String(
      row.college_day_start || INITIAL_SETTINGS.collegeDayStart
    ),
    collegeDayEnd: String(
      row.college_day_end || INITIAL_SETTINGS.collegeDayEnd
    ),
  };
}

async function seedInitialDataToSupabase(client: SupabaseClient): Promise<void> {
  const initialResources = createInitialResources();
  const initialTeachers = initialResources.filter((r) => r.type === 'faculty');
  const initialRooms = initialResources.filter((r) => r.type === 'room');
  const initialTimetable = createInitialTimetable();

  const [tErr, rErr, sErr] = await Promise.all([
    client.from('teachers').upsert(initialTeachers.map(toDbTeacherRow)),
    client.from('rooms').upsert(initialRooms.map(toDbRoomRow)),
    client.from('app_settings').upsert({
      id: 'default',
      strict_lab_requirement: INITIAL_SETTINGS.strictLabRequirement,
      strict_subject_match: INITIAL_SETTINGS.strictSubjectMatch,
      coordinator_name: INITIAL_SETTINGS.coordinatorName,
      department_name: INITIAL_SETTINGS.departmentName,
      college_day_start: INITIAL_SETTINGS.collegeDayStart,
      college_day_end: INITIAL_SETTINGS.collegeDayEnd,
      updated_at: new Date().toISOString(),
    }),
  ]);
  assertNoError(tErr.error, 'Seed teachers');
  assertNoError(rErr.error, 'Seed rooms');
  assertNoError(sErr.error, 'Seed settings');

  // Insert timetable entries after teachers & rooms so foreign keys succeed
  const ttErr = await client
    .from('timetable_entries')
    .upsert(initialTimetable.map(toDbTimetableRow));
  assertNoError(ttErr.error, 'Seed timetable_entries');
}

export async function loadWorkspaceFromSupabase(
  customClient?: SupabaseClient | null
): Promise<SupabaseWorkspaceData> {
  if (!customClient && !hasSupabaseEnv()) {
    return {
      timetable: [],
      resources: [],
      disruptions: [],
      notifications: [],
      settings: { ...INITIAL_SETTINGS },
      persistence: {
        status: 'error',
        errorTitle: 'Missing Supabase Environment Variables',
        errorMessage:
          'VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY is not configured in .env.local.',
      },
    };
  }

  let client: SupabaseClient;
  try {
    client = getClientOrThrow(customClient);
  } catch (err) {
    return {
      timetable: [],
      resources: [],
      disruptions: [],
      notifications: [],
      settings: { ...INITIAL_SETTINGS },
      persistence: {
        status: 'error',
        errorTitle: 'Supabase Client Error',
        errorMessage: err instanceof Error ? err.message : 'Unable to initialize client.',
      },
    };
  }

  try {
    const [
      teachersRes,
      roomsRes,
      timetableRes,
      disruptionsRes,
      changesRes,
      notifRes,
      settingsRes,
    ] = await Promise.all([
      client.from('teachers').select('*').order('name', { ascending: true }),
      client.from('rooms').select('*').order('name', { ascending: true }),
      client
        .from('timetable_entries')
        .select('*')
        .order('start_time', { ascending: true }),
      client
        .from('disruptions')
        .select('*')
        .order('created_at', { ascending: false }),
      client
        .from('timetable_changes')
        .select('*')
        .order('created_at', { ascending: true }),
      client
        .from('student_notifications')
        .select('*')
        .order('created_at', { ascending: false }),
      client.from('app_settings').select('*').eq('id', 'default').maybeSingle(),
    ]);

    const firstError =
      teachersRes.error ||
      roomsRes.error ||
      timetableRes.error ||
      disruptionsRes.error ||
      changesRes.error ||
      notifRes.error ||
      settingsRes.error;

    if (firstError) {
      const isMissingSchema =
        firstError.code === 'PGRST205' ||
        /could not find the table/i.test(firstError.message);

      return {
        timetable: [],
        resources: [],
        disruptions: [],
        notifications: [],
        settings: { ...INITIAL_SETTINGS },
        persistence: {
          status: isMissingSchema ? 'setup_required' : 'error',
          errorTitle: isMissingSchema
            ? 'Supabase Database Tables Required'
            : `Supabase Query Error (${firstError.code || 'ERR'})`,
          errorMessage: isMissingSchema
            ? 'Connected to your Supabase project, but the ClassRescue schema tables (teachers, rooms, timetable_entries, disruptions, timetable_changes, student_notifications, app_settings) have not been created yet.'
            : firstError.message,
        },
      };
    }

    const teacherRows = teachersRes.data ?? [];
    const roomRows = roomsRes.data ?? [];
    const ttRows = timetableRes.data ?? [];

    // Seed exact initial timetable & resources on first empty connection
    if (teacherRows.length === 0 && roomRows.length === 0 && ttRows.length === 0) {
      await seedInitialDataToSupabase(client);
      return loadWorkspaceFromSupabase(client);
    }

    const teachers = teacherRows.map((r) =>
      fromDbTeacherRow(r as Record<string, unknown>)
    );
    const rooms = roomRows.map((r) =>
      fromDbRoomRow(r as Record<string, unknown>)
    );
    const resources = [...teachers, ...rooms];
    const timetable = ttRows.map((r) =>
      fromDbTimetableRow(r as Record<string, unknown>)
    );
    const notifications = (notifRes.data ?? []).map((r) =>
      fromDbNotificationRow(r as Record<string, unknown>)
    );
    const changes = (changesRes.data ?? []).map((r) =>
      fromDbTimetableChangeRow(r as Record<string, unknown>)
    );

    const changesByDisruption = new Map<string, EntryResolution[]>();
    for (const c of changes) {
      const list = changesByDisruption.get(c.disruptionId) ?? [];
      list.push(c);
      changesByDisruption.set(c.disruptionId, list);
    }

    const notifByDisruption = new Map<string, StudentNotification>();
    for (const n of notifications) {
      if (n.disruptionId && !notifByDisruption.has(n.disruptionId)) {
        notifByDisruption.set(n.disruptionId, n);
      }
    }

    const disruptions: DisruptionRecord[] = (disruptionsRes.data ?? []).map(
      (row) => {
        const r = row as Record<string, unknown>;
        const id = String(r.id);
        return {
          id,
          prompt: String(r.prompt),
          parsed: r.parsed as DisruptionRecord['parsed'],
          outcome: r.outcome as DisruptionRecord['outcome'],
          summary: String(r.summary),
          resolutions: changesByDisruption.get(id) ?? [],
          clashChecks: Array.isArray(r.clash_checks)
            ? (r.clash_checks as DisruptionRecord['clashChecks'])
            : [],
          allClashesPassed: Boolean(r.all_clashes_passed),
          notificationMessage: notifByDisruption.get(id)?.message ?? '',
          targetClasses: Array.isArray(r.target_classes)
            ? (r.target_classes as string[])
            : [],
          createdAt: String(r.created_at),
        };
      }
    );

    const settings = fromDbSettingsRow(
      settingsRes.data as Record<string, unknown> | null
    );

    return {
      timetable,
      resources,
      disruptions,
      notifications,
      settings,
      persistence: {
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      timetable: [],
      resources: [],
      disruptions: [],
      notifications: [],
      settings: { ...INITIAL_SETTINGS },
      persistence: {
        status: 'error',
        errorTitle: 'Supabase Connection Failed',
        errorMessage:
          err instanceof Error ? err.message : 'Unable to reach Supabase.',
      },
    };
  }
}

export async function saveRescueExecutionToSupabase(
  params: {
    disruption: DisruptionRecord;
    notification: StudentNotification | null;
    nextTimetable: TimetableEntry[];
    nextResources: ResourceItem[];
    modifiedEntryIds: string[];
    modifiedResourceIds: string[];
  },
  customClient?: SupabaseClient | null
): Promise<string> {
  const client = getClientOrThrow(customClient);

  // 1. Insert disruption first (referenced by timetable_entries, timetable_changes, student_notifications)
  const disRes = await client
    .from('disruptions')
    .insert([toDbDisruptionRow(params.disruption)]);
  assertNoError(disRes.error, 'Insert disruption');

  // 2. Update modified teachers and rooms (unavailable_windows)
  const modifiedTeachers = params.nextResources.filter(
    (r) => r.type === 'faculty' && params.modifiedResourceIds.includes(r.id)
  );
  const modifiedRooms = params.nextResources.filter(
    (r) => r.type === 'room' && params.modifiedResourceIds.includes(r.id)
  );

  if (modifiedTeachers.length > 0) {
    const tRes = await client
      .from('teachers')
      .upsert(modifiedTeachers.map(toDbTeacherRow));
    assertNoError(tRes.error, 'Update teachers availability');
  }

  if (modifiedRooms.length > 0) {
    const rRes = await client
      .from('rooms')
      .upsert(modifiedRooms.map(toDbRoomRow));
    assertNoError(rRes.error, 'Update rooms availability');
  }

  // 3. Update affected timetable_entries
  const modifiedEntries = params.nextTimetable.filter((e) =>
    params.modifiedEntryIds.includes(e.id)
  );
  if (modifiedEntries.length > 0) {
    const ttRes = await client
      .from('timetable_entries')
      .upsert(modifiedEntries.map(toDbTimetableRow));
    assertNoError(ttRes.error, 'Update timetable entries');
  }

  // 4. Insert relational timetable_changes
  if (params.disruption.resolutions.length > 0) {
    const chgRes = await client
      .from('timetable_changes')
      .insert(params.disruption.resolutions.map(toDbTimetableChangeRow));
    assertNoError(chgRes.error, 'Insert timetable changes');
  }

  // 5. Insert generated student_notification
  if (params.notification) {
    const notifRes = await client
      .from('student_notifications')
      .insert([toDbNotificationRow(params.notification)]);
    assertNoError(notifRes.error, 'Insert student notification');
  }

  return new Date().toISOString();
}

export async function createTimetableEntryInSupabase(
  entry: TimetableEntry,
  customClient?: SupabaseClient | null
): Promise<TimetableEntry> {
  const client = getClientOrThrow(customClient);
  const { data, error } = await client
    .from('timetable_entries')
    .insert([toDbTimetableRow(entry)])
    .select()
    .single();
  assertNoError(error, 'Create timetable entry');
  return fromDbTimetableRow(data as Record<string, unknown>);
}

export async function updateTimetableEntryInSupabase(
  entry: TimetableEntry,
  customClient?: SupabaseClient | null
): Promise<TimetableEntry> {
  const client = getClientOrThrow(customClient);
  const { data, error } = await client
    .from('timetable_entries')
    .update(toDbTimetableRow(entry))
    .eq('id', entry.id)
    .select()
    .single();
  assertNoError(error, 'Update timetable entry');
  return fromDbTimetableRow(data as Record<string, unknown>);
}

export async function deleteTimetableEntryInSupabase(
  id: string,
  customClient?: SupabaseClient | null
): Promise<void> {
  const client = getClientOrThrow(customClient);
  const { error } = await client.from('timetable_entries').delete().eq('id', id);
  assertNoError(error, 'Delete timetable entry');
}

export async function createResourceInSupabase(
  resource: ResourceItem,
  customClient?: SupabaseClient | null
): Promise<ResourceItem> {
  const client = getClientOrThrow(customClient);
  if (resource.type === 'faculty') {
    const { data, error } = await client
      .from('teachers')
      .insert([toDbTeacherRow(resource)])
      .select()
      .single();
    assertNoError(error, 'Create teacher');
    return fromDbTeacherRow(data as Record<string, unknown>);
  }
  const { data, error } = await client
    .from('rooms')
    .insert([toDbRoomRow(resource)])
    .select()
    .single();
  assertNoError(error, 'Create room');
  return fromDbRoomRow(data as Record<string, unknown>);
}

export async function updateResourceInSupabase(
  resource: ResourceItem,
  previousName: string,
  customClient?: SupabaseClient | null
): Promise<ResourceItem> {
  const client = getClientOrThrow(customClient);
  if (resource.type === 'faculty') {
    const { data, error } = await client
      .from('teachers')
      .update(toDbTeacherRow(resource))
      .eq('id', resource.id)
      .select()
      .single();
    assertNoError(error, 'Update teacher');

    if (previousName !== resource.name) {
      const syncErr = await client
        .from('timetable_entries')
        .update({ faculty: resource.name, updated_at: new Date().toISOString() })
        .eq('teacher_id', resource.id);
      assertNoError(syncErr.error, 'Sync renamed teacher in timetable');
    }
    return fromDbTeacherRow(data as Record<string, unknown>);
  }

  const { data, error } = await client
    .from('rooms')
    .update(toDbRoomRow(resource))
    .eq('id', resource.id)
    .select()
    .single();
  assertNoError(error, 'Update room');

  if (previousName !== resource.name) {
    const syncErr = await client
      .from('timetable_entries')
      .update({ room: resource.name, updated_at: new Date().toISOString() })
      .eq('room_id', resource.id);
    assertNoError(syncErr.error, 'Sync renamed room in timetable');
  }
  return fromDbRoomRow(data as Record<string, unknown>);
}

export async function deleteResourceInSupabase(
  resource: ResourceItem,
  customClient?: SupabaseClient | null
): Promise<void> {
  const client = getClientOrThrow(customClient);
  const table = resource.type === 'faculty' ? 'teachers' : 'rooms';
  const { error } = await client.from(table).delete().eq('id', resource.id);
  assertNoError(error, `Delete ${resource.type}`);
}

export async function createNotificationInSupabase(
  notification: StudentNotification,
  customClient?: SupabaseClient | null
): Promise<StudentNotification> {
  const client = getClientOrThrow(customClient);
  const { data, error } = await client
    .from('student_notifications')
    .insert([toDbNotificationRow(notification)])
    .select()
    .single();
  assertNoError(error, 'Create student notification');
  return fromDbNotificationRow(data as Record<string, unknown>);
}

export async function updateNotificationInSupabase(
  notification: StudentNotification,
  customClient?: SupabaseClient | null
): Promise<StudentNotification> {
  const client = getClientOrThrow(customClient);
  const { data, error } = await client
    .from('student_notifications')
    .update(toDbNotificationRow(notification))
    .eq('id', notification.id)
    .select()
    .single();
  assertNoError(error, 'Update student notification');
  return fromDbNotificationRow(data as Record<string, unknown>);
}

export async function deleteNotificationInSupabase(
  id: string,
  customClient?: SupabaseClient | null
): Promise<void> {
  const client = getClientOrThrow(customClient);
  const { error } = await client
    .from('student_notifications')
    .delete()
    .eq('id', id);
  assertNoError(error, 'Delete student notification');
}

export async function deleteDisruptionInSupabase(
  id: string,
  customClient?: SupabaseClient | null
): Promise<void> {
  const client = getClientOrThrow(customClient);
  const { error } = await client.from('disruptions').delete().eq('id', id);
  assertNoError(error, 'Delete disruption');
}

export async function saveSettingsToSupabase(
  settings: AppSettings,
  customClient?: SupabaseClient | null
): Promise<void> {
  const client = getClientOrThrow(customClient);
  const { error } = await client.from('app_settings').upsert({
    id: 'default',
    strict_lab_requirement: settings.strictLabRequirement,
    strict_subject_match: settings.strictSubjectMatch,
    coordinator_name: settings.coordinatorName,
    department_name: settings.departmentName,
    college_day_start: settings.collegeDayStart,
    college_day_end: settings.collegeDayEnd,
    updated_at: new Date().toISOString(),
  });
  assertNoError(error, 'Save app settings');
}

export async function resetWorkspaceInSupabase(
  customClient?: SupabaseClient | null
): Promise<SupabaseWorkspaceData> {
  const client = getClientOrThrow(customClient);

  // Clear child tables first cleanly
  const delChanges = await client
    .from('timetable_changes')
    .delete()
    .neq('id', '');
  assertNoError(delChanges.error, 'Clear timetable_changes');

  const delNotifs = await client
    .from('student_notifications')
    .delete()
    .neq('id', '');
  assertNoError(delNotifs.error, 'Clear student_notifications');

  const delTt = await client
    .from('timetable_entries')
    .delete()
    .neq('id', '');
  assertNoError(delTt.error, 'Clear timetable_entries');

  const delDis = await client.from('disruptions').delete().neq('id', '');
  assertNoError(delDis.error, 'Clear disruptions');

  const delT = await client.from('teachers').delete().neq('id', '');
  assertNoError(delT.error, 'Clear teachers');

  const delR = await client.from('rooms').delete().neq('id', '');
  assertNoError(delR.error, 'Clear rooms');

  await seedInitialDataToSupabase(client);
  return loadWorkspaceFromSupabase(client);
}
