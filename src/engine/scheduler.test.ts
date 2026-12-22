import { describe, expect, it } from 'vitest';
import {
  createInitialResources,
  createInitialTimetable,
  INITIAL_SETTINGS,
} from '../data/initialData';
import { parseDisruptionPrompt } from './parser';
import { executeDisruptionRescue, validateTimetable } from './scheduler';

describe('ClassRescue NLP Parser & Deterministic Scheduling Engine', () => {
  it('parses "Patil sir is on leave after 11." and rescues only the 11:00–12:00 SY-B DSA class', () => {
    const timetable = createInitialTimetable();
    const resources = createInitialResources();

    const result = executeDisruptionRescue(
      'Patil sir is on leave after 11.',
      timetable,
      resources,
      INITIAL_SETTINGS
    );

    expect(result.record.outcome).toBe('rescued');
    expect(result.record.allClashesPassed).toBe(true);
    expect(result.record.resolutions).toHaveLength(1);
    expect(result.record.resolutions[0].className).toBe('SY-B');
    expect(result.record.resolutions[0].startTime).toBe('11:00');
    expect(result.record.resolutions[0].afterFaculty).toBe('Deshmukh');

    const sya10 = result.nextTimetable.find((t) => t.id === 'tt-sya-dsa-10');
    expect(sya10?.faculty).toBe('Patil');
    expect(sya10?.status).toBe('scheduled');

    const syb11 = result.nextTimetable.find((t) => t.id === 'tt-syb-dsa-11');
    expect(syb11?.faculty).toBe('Deshmukh');
    expect(syb11?.teacherId).toBe('res-fac-deshmukh');
    expect(syb11?.originalFaculty).toBe('Patil');
    expect(syb11?.status).toBe('repaired');

    expect(result.notification?.message).toContain('SY-B');
    expect(result.notification?.message).toContain('Deshmukh');
  });

  it('parses "Patil sir won\'t be available post 11." identically to after 11', () => {
    const parsed = parseDisruptionPrompt(
      "Patil sir won't be available post 11.",
      createInitialResources(),
      createInitialTimetable()
    );
    expect(parsed.targets).toHaveLength(1);
    expect(parsed.targets[0].entityName).toBe('Patil');
    expect(parsed.timeWindow.startTime).toBe('11:00');
    expect(parsed.timeWindow.isAllDay).toBe(false);
  });

  it('rescues "Lab 2 PCs are not working today." by shifting DBMS Lab to Lab 1 (not a theory room)', () => {
    const result = executeDisruptionRescue(
      'Lab 2 PCs are not working today.',
      createInitialTimetable(),
      createInitialResources(),
      INITIAL_SETTINGS
    );

    expect(result.record.outcome).toBe('rescued');
    expect(result.record.allClashesPassed).toBe(true);
    expect(result.record.resolutions).toHaveLength(1);
    expect(result.record.resolutions[0].className).toBe('SY-A');
    expect(result.record.resolutions[0].afterRoom).toBe('Lab 1');

    const updatedDbms = result.nextTimetable.find((t) => t.id === 'tt-sya-dbms-11');
    expect(updatedDbms?.room).toBe('Lab 1');
    expect(updatedDbms?.roomId).toBe('res-room-lab1');
    expect(updatedDbms?.status).toBe('repaired');
  });

  it('rescues "Room 302 is unavailable from 12." without disturbing 11:00–12:00 SY-B DSA in 302', () => {
    const result = executeDisruptionRescue(
      'Room 302 is unavailable from 12.',
      createInitialTimetable(),
      createInitialResources(),
      INITIAL_SETTINGS
    );

    expect(result.record.outcome).toBe('rescued');
    expect(result.record.resolutions).toHaveLength(1);
    expect(result.record.resolutions[0].className).toBe('SY-B');
    expect(result.record.resolutions[0].subject).toBe('Maths');
    expect(result.record.resolutions[0].afterRoom).toBe('301');

    const syb11 = result.nextTimetable.find((t) => t.id === 'tt-syb-dsa-11');
    expect(syb11?.room).toBe('302');
  });

  it('handles sequential disruptions using the already updated timetable and prevents re-assigning unavailable teachers', () => {
    const step1 = executeDisruptionRescue(
      'Patil sir is on leave after 11.',
      createInitialTimetable(),
      createInitialResources(),
      INITIAL_SETTINGS
    );
    expect(step1.record.outcome).toBe('rescued');

    const step2 = executeDisruptionRescue(
      'Deshmukh is not available at 11.',
      step1.nextTimetable,
      step1.nextResources,
      INITIAL_SETTINGS
    );
    expect(step2.record.outcome).toBe('rescued');
    expect(step2.record.resolutions[0].beforeFaculty).toBe('Deshmukh');
    expect(step2.record.resolutions[0].afterFaculty).toBe('Joshi');

    const syb11 = step2.nextTimetable.find((t) => t.id === 'tt-syb-dsa-11');
    expect(syb11?.faculty).toBe('Joshi');
    expect(syb11?.teacherId).toBe('res-fac-joshi');
    expect(syb11?.originalFaculty).toBe('Patil');

    const validation = validateTimetable(step2.nextTimetable, step2.nextResources);
    expect(validation.allPassed).toBe(true);

    const step3 = executeDisruptionRescue(
      "Joshi won't be available post 11.",
      step2.nextTimetable,
      step2.nextResources,
      INITIAL_SETTINGS
    );
    expect(step3.record.outcome).toBe('partial');
    expect(step3.record.resolutions).toHaveLength(2);
    expect(step3.record.resolutions[0].resolved).toBe(false);
    expect(step3.record.resolutions[0].explanation).toContain('No valid solution exists');
    expect(step3.record.resolutions[1].resolved).toBe(true);
    expect(step3.record.resolutions[1].afterFaculty).toBe('Deshmukh');

    const step4 = executeDisruptionRescue(
      'Deshmukh is on leave from 12.',
      step3.nextTimetable,
      step3.nextResources,
      INITIAL_SETTINGS
    );
    expect(step4.record.outcome).toBe('unresolvable');
    expect(step4.record.resolutions[0].resolved).toBe(false);
  });

  it('reports clearly when no valid lab replacement exists after sequential lab failures', () => {
    const step1 = executeDisruptionRescue(
      'Lab 2 PCs are not working today.',
      createInitialTimetable(),
      createInitialResources(),
      INITIAL_SETTINGS
    );
    expect(step1.record.outcome).toBe('rescued');

    const step2 = executeDisruptionRescue(
      'Lab 1 has a power outage today.',
      step1.nextTimetable,
      step1.nextResources,
      INITIAL_SETTINGS
    );
    expect(step2.record.outcome).toBe('unresolvable');
    expect(step2.record.resolutions[0].resolved).toBe(false);
    expect(step2.record.resolutions[0].candidates.some((c) => c.reason.includes('lacks lab PCs'))).toBe(true);
  });

  it('does not confuse room/lab numbers (e.g., Lab 2, Room 302) with time hours', () => {
    const parsed = parseDisruptionPrompt(
      'Room 302 and Room 301 are unavailable today.',
      createInitialResources(),
      createInitialTimetable()
    );
    expect(parsed.targets.map((t) => t.entityName).sort()).toEqual(['301', '302']);
    expect(parsed.timeWindow.isAllDay).toBe(true);

    const parsedLab = parseDisruptionPrompt(
      'Lab 2 - 11 to 12 not working',
      createInitialResources(),
      createInitialTimetable()
    );
    expect(parsedLab.targets.map((t) => t.entityName)).toEqual(['Lab 2']);
    expect(parsedLab.timeWindow.startTime).toBe('11:00');
    expect(parsedLab.timeWindow.endTime).toBe('12:00');
  });

  it('tracks no-impact unavailability windows for subsequent disruptions', () => {
    const step1 = executeDisruptionRescue(
      'Joshi is unavailable before 11.',
      createInitialTimetable(),
      createInitialResources(),
      INITIAL_SETTINGS
    );
    expect(step1.record.outcome).toBe('no_impact');

    const step2 = executeDisruptionRescue(
      'Patil sir is on leave before 11.',
      step1.nextTimetable,
      step1.nextResources,
      INITIAL_SETTINGS
    );
    expect(step2.record.outcome).toBe('unresolvable');
    expect(step2.record.resolutions[0].resolved).toBe(false);
  });

  it('handles the full 3-disruption sequential recovery chain with 0 clashes', () => {
    const s1 = executeDisruptionRescue(
      'Patil sir is on leave after 11.',
      createInitialTimetable(),
      createInitialResources(),
      INITIAL_SETTINGS
    );
    const s2 = executeDisruptionRescue(
      'Lab 2 PCs are not working today.',
      s1.nextTimetable,
      s1.nextResources,
      INITIAL_SETTINGS
    );
    const s3 = executeDisruptionRescue(
      'Room 302 is unavailable from 12.',
      s2.nextTimetable,
      s2.nextResources,
      INITIAL_SETTINGS
    );

    expect(s1.record.outcome).toBe('rescued');
    expect(s2.record.outcome).toBe('rescued');
    expect(s3.record.outcome).toBe('rescued');

    const repaired = s3.nextTimetable.filter((e) => e.status === 'repaired');
    const scheduled = s3.nextTimetable.filter((e) => e.status === 'scheduled');
    expect(repaired).toHaveLength(3);
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0].id).toBe('tt-sya-dsa-10');

    const validation = validateTimetable(s3.nextTimetable, s3.nextResources);
    expect(validation.allPassed).toBe(true);
  });
});
