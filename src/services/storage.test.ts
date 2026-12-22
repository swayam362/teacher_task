import { describe, expect, it } from 'vitest';
import { SupabaseClient } from '@supabase/supabase-js';
import {
  createInitialResources,
  createInitialTimetable,
} from '../data/initialData';
import { executeDisruptionRescue } from '../engine/scheduler';
import {
  fromDbNotificationRow,
  fromDbRoomRow,
  fromDbSettingsRow,
  fromDbTeacherRow,
  fromDbTimetableChangeRow,
  fromDbTimetableRow,
  loadWorkspaceFromSupabase,
  saveRescueExecutionToSupabase,
  toDbDisruptionRow,
  toDbNotificationRow,
  toDbRoomRow,
  toDbTeacherRow,
  toDbTimetableChangeRow,
  toDbTimetableRow,
} from './storage';

describe('Supabase Relational Mappers & Persistence Layer', () => {
  it('round-trips teachers, rooms, timetable entries, changes, and notifications cleanly', () => {
    const resources = createInitialResources();
    const teacher = resources.find((r) => r.type === 'faculty')!;
    const room = resources.find((r) => r.type === 'room')!;
    const tt = createInitialTimetable()[0];

    expect(fromDbTeacherRow(toDbTeacherRow(teacher))).toEqual(teacher);
    expect(fromDbRoomRow(toDbRoomRow(room))).toEqual(room);

    const mappedTt = fromDbTimetableRow(toDbTimetableRow(tt));
    expect(mappedTt.id).toBe(tt.id);
    expect(mappedTt.teacherId).toBe(tt.teacherId);
    expect(mappedTt.roomId).toBe(tt.roomId);
    expect(mappedTt.faculty).toBe(tt.faculty);
    expect(mappedTt.room).toBe(tt.room);

    const rescue = executeDisruptionRescue(
      'Patil sir is on leave after 11.',
      createInitialTimetable(),
      createInitialResources(),
      fromDbSettingsRow(null)
    );
    const chg = rescue.record.resolutions[0];
    expect(fromDbTimetableChangeRow(toDbTimetableChangeRow(chg))).toEqual(chg);

    const notif = rescue.notification!;
    expect(fromDbNotificationRow(toDbNotificationRow(notif))).toEqual(notif);

    const disRow = toDbDisruptionRow(rescue.record);
    expect(disRow.id).toBe(rescue.record.id);
    expect(disRow.all_clashes_passed).toBe(true);
  });

  it('reports setup_required when Supabase returns PGRST205 (tables missing)', async () => {
    const mockClient = {
      from: () => ({
        select: () => ({
          order: async () => ({
            data: null,
            error: {
              code: 'PGRST205',
              message: "Could not find the table 'public.teachers' in the schema cache",
            },
          }),
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    const loaded = await loadWorkspaceFromSupabase(mockClient);
    expect(loaded.persistence.status).toBe('setup_required');
    expect(loaded.timetable).toEqual([]);
    expect(loaded.resources).toEqual([]);
  });

  it('saves disruption, teacher unavailability, timetable update, timetable_changes, and notification in relational order', async () => {
    const rescue = executeDisruptionRescue(
      'Patil sir is on leave after 11.',
      createInitialTimetable(),
      createInitialResources(),
      fromDbSettingsRow(null)
    );

    const calls: string[] = [];
    const mockClient = {
      from: (table: string) => ({
        insert: async () => {
          calls.push(`insert:${table}`);
          return { error: null };
        },
        upsert: async () => {
          calls.push(`upsert:${table}`);
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;

    await saveRescueExecutionToSupabase(
      {
        disruption: rescue.record,
        notification: rescue.notification,
        nextTimetable: rescue.nextTimetable,
        nextResources: rescue.nextResources,
        modifiedEntryIds: rescue.modifiedEntryIds,
        modifiedResourceIds: rescue.modifiedResourceIds,
      },
      mockClient
    );

    expect(calls).toEqual([
      'insert:disruptions',
      'upsert:teachers',
      'upsert:timetable_entries',
      'insert:timetable_changes',
      'insert:student_notifications',
    ]);
  });
});
