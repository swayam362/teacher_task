import {
  AppSettings,
  CandidateEvaluation,
  ClashCheckItem,
  DisruptionOutcome,
  DisruptionRecord,
  EntryResolution,
  ResourceItem,
  StudentNotification,
  TimeSlot,
  TimetableEntry,
} from '../types/timetable';
import { parseDisruptionPrompt } from './parser';
import {
  formatSlots,
  formatTimeRange,
  intervalsOverlap,
  slotCoveredByAny,
  subtractIntervals,
} from './timeUtils';

export function computeLiveFreePeriods(
  resource: ResourceItem,
  timetable: TimetableEntry[]
): TimeSlot[] {
  const activeBookings: TimeSlot[] = timetable
    .filter((entry) =>
      resource.type === 'faculty'
        ? entry.faculty === resource.name
        : entry.room === resource.name
    )
    .map((entry) => ({ start: entry.startTime, end: entry.endTime }));

  const disruptionBlocks: TimeSlot[] = resource.unavailableWindows.map((u) => ({
    start: u.start,
    end: u.end,
  }));

  return subtractIntervals(resource.freePeriods, [
    ...activeBookings,
    ...disruptionBlocks,
  ]);
}

export function validateTimetable(
  timetable: TimetableEntry[],
  resources: ResourceItem[]
): { checks: ClashCheckItem[]; allPassed: boolean } {
  const facultyConflicts: string[] = [];
  const roomConflicts: string[] = [];
  const cohortConflicts: string[] = [];
  const unavailableConflicts: string[] = [];

  for (let i = 0; i < timetable.length; i++) {
    const a = timetable[i];
    for (let j = i + 1; j < timetable.length; j++) {
      const b = timetable[j];
      if (!intervalsOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) {
        continue;
      }
      if (a.faculty === b.faculty) {
        facultyConflicts.push(
          `${a.faculty} double-booked (${a.className} ${a.subject} & ${b.className} ${b.subject} at ${a.startTime}–${a.endTime})`
        );
      }
      if (a.room === b.room) {
        roomConflicts.push(
          `${a.room} double-booked (${a.className} & ${b.className} at ${a.startTime}–${a.endTime})`
        );
      }
      if (a.className === b.className) {
        cohortConflicts.push(
          `${a.className} has overlapping classes (${a.subject} & ${b.subject} at ${a.startTime}–${a.endTime})`
        );
      }
    }

    if (a.status !== 'unresolvable') {
      const facRes = resources.find((r) => r.type === 'faculty' && r.name === a.faculty);
      const roomRes = resources.find((r) => r.type === 'room' && r.name === a.room);
      if (
        facRes?.unavailableWindows.some((w) =>
          intervalsOverlap(a.startTime, a.endTime, w.start, w.end)
        )
      ) {
        unavailableConflicts.push(
          `Faculty ${a.faculty} still assigned during disrupted window (${a.startTime}–${a.endTime})`
        );
      }
      if (
        roomRes?.unavailableWindows.some((w) =>
          intervalsOverlap(a.startTime, a.endTime, w.start, w.end)
        )
      ) {
        unavailableConflicts.push(
          `Room ${a.room} still assigned during disrupted window (${a.startTime}–${a.endTime})`
        );
      }
    }
  }

  const checks: ClashCheckItem[] = [
    {
      rule: 'Zero Faculty Double-Booking',
      passed: facultyConflicts.length === 0,
      detail:
        facultyConflicts.length === 0
          ? 'No faculty member is assigned to overlapping lectures.'
          : facultyConflicts.join('; '),
    },
    {
      rule: 'Zero Room / Lab Collisions',
      passed: roomConflicts.length === 0,
      detail:
        roomConflicts.length === 0
          ? 'No room or lab hosts multiple concurrent batches.'
          : roomConflicts.join('; '),
    },
    {
      rule: 'Zero Student Cohort Overlap',
      passed: cohortConflicts.length === 0,
      detail:
        cohortConflicts.length === 0
          ? 'Every batch has at most one class per period.'
          : cohortConflicts.join('; '),
    },
    {
      rule: 'Disruption Constraint Compliance',
      passed: unavailableConflicts.length === 0,
      detail:
        unavailableConflicts.length === 0
          ? 'No active entry relies on an unavailable teacher or room.'
          : unavailableConflicts.join('; '),
    },
  ];

  return {
    checks,
    allPassed: checks.every((c) => c.passed),
  };
}

function normalizeSubject(subject: string): string {
  return subject.toLowerCase().replace(/\s+lab$/i, '').trim();
}

function subjectMatches(list: string[] | undefined, targetSubject: string): boolean {
  if (!list || list.length === 0) return false;
  const exact = targetSubject.toLowerCase();
  const stem = normalizeSubject(targetSubject);
  return list.some((s) => {
    const sl = s.toLowerCase();
    return sl === exact || normalizeSubject(sl) === stem;
  });
}

function evaluateFacultyCandidates(
  entry: TimetableEntry,
  resources: ResourceItem[],
  workingTimetable: TimetableEntry[],
  excludedTargets: Set<string>,
  settings: AppSettings
): CandidateEvaluation[] {
  const facultyList = resources.filter((r) => r.type === 'faculty');
  const evaluations: CandidateEvaluation[] = [];

  for (const fac of facultyList) {
    const liveFree = computeLiveFreePeriods(fac, workingTimetable);
    const freeLabel = formatSlots(fac.freePeriods);

    if (fac.name === entry.faculty) {
      evaluations.push({
        resourceName: fac.name,
        resourceType: 'faculty',
        eligible: false,
        selected: false,
        score: -1000,
        freePeriodsLabel: freeLabel,
        reason: 'Original faculty — unavailable for this slot.',
      });
      continue;
    }

    const activeDisruption = fac.unavailableWindows.find((w) =>
      intervalsOverlap(entry.startTime, entry.endTime, w.start, w.end)
    );
    if (activeDisruption || excludedTargets.has(`faculty:${fac.name}`)) {
      evaluations.push({
        resourceName: fac.name,
        resourceType: 'faculty',
        eligible: false,
        selected: false,
        score: -500,
        freePeriodsLabel: freeLabel,
        reason: `Unavailable (${activeDisruption?.reason ?? 'current disruption'}) during ${entry.startTime}–${entry.endTime}.`,
      });
      continue;
    }

    const clash = workingTimetable.find(
      (other) =>
        other.id !== entry.id &&
        other.faculty === fac.name &&
        intervalsOverlap(entry.startTime, entry.endTime, other.startTime, other.endTime)
    );
    if (clash) {
      evaluations.push({
        resourceName: fac.name,
        resourceType: 'faculty',
        eligible: false,
        selected: false,
        score: -200,
        freePeriodsLabel: freeLabel,
        reason: `Schedule clash — teaching ${clash.className} ${clash.subject} in ${clash.room} (${clash.startTime}–${clash.endTime}).`,
      });
      continue;
    }

    if (!slotCoveredByAny(liveFree, entry.startTime, entry.endTime)) {
      evaluations.push({
        resourceName: fac.name,
        resourceType: 'faculty',
        eligible: false,
        selected: false,
        score: -100,
        freePeriodsLabel: freeLabel,
        reason: `Not free at ${entry.startTime}–${entry.endTime} (declared free: ${freeLabel}).`,
      });
      continue;
    }

    const isPrimary = subjectMatches(fac.subjects, entry.subject);
    const isSecondary = subjectMatches(fac.secondarySubjects, entry.subject);
    if (settings.strictSubjectMatch && !isPrimary && !isSecondary) {
      const teaches = fac.subjects?.join(', ') || 'other courses';
      evaluations.push({
        resourceName: fac.name,
        resourceType: 'faculty',
        eligible: false,
        selected: false,
        score: -80,
        freePeriodsLabel: freeLabel,
        reason: `Subject mismatch — qualified for ${teaches}, not ${entry.subject}.`,
      });
      continue;
    }

    let score = 10;
    let fitNote = 'Cross-subject emergency substitute';
    if (isPrimary) {
      score += 100;
      fitNote = `Primary subject match (${entry.subject})`;
    } else if (isSecondary) {
      score += 40;
      fitNote = `Qualified backup for ${entry.subject}`;
    }

    const dailyLoad = workingTimetable.filter((t) => t.faculty === fac.name).length;
    score -= dailyLoad * 5;

    evaluations.push({
      resourceName: fac.name,
      resourceType: 'faculty',
      eligible: true,
      selected: false,
      score,
      freePeriodsLabel: freeLabel,
      reason: `Free ${formatSlots(liveFree)}, zero timetable clash, ${fitNote.toLowerCase()} (current classes today: ${dailyLoad}).`,
    });
  }

  evaluations.sort((a, b) => b.score - a.score);
  const best = evaluations.find((c) => c.eligible);
  if (best) best.selected = true;
  return evaluations;
}

function evaluateRoomCandidates(
  entry: TimetableEntry,
  resources: ResourceItem[],
  workingTimetable: TimetableEntry[],
  excludedTargets: Set<string>,
  settings: AppSettings
): CandidateEvaluation[] {
  const roomList = resources.filter((r) => r.type === 'room');
  const needsLab = entry.requiresLab || /\blab\b/i.test(entry.subject);
  const evaluations: CandidateEvaluation[] = [];

  for (const room of roomList) {
    const liveFree = computeLiveFreePeriods(room, workingTimetable);
    const freeLabel = formatSlots(room.freePeriods);
    const isWorkingLab = room.roomKind === 'lab' || Boolean(room.hasPcs);

    if (room.name === entry.room) {
      evaluations.push({
        resourceName: room.name,
        resourceType: 'room',
        eligible: false,
        selected: false,
        score: -1000,
        freePeriodsLabel: freeLabel,
        reason: 'Disrupted room — unavailable for this slot.',
      });
      continue;
    }

    const activeDisruption = room.unavailableWindows.find((w) =>
      intervalsOverlap(entry.startTime, entry.endTime, w.start, w.end)
    );
    if (activeDisruption || excludedTargets.has(`room:${room.name}`)) {
      evaluations.push({
        resourceName: room.name,
        resourceType: 'room',
        eligible: false,
        selected: false,
        score: -500,
        freePeriodsLabel: freeLabel,
        reason: `Unavailable (${activeDisruption?.reason ?? 'current disruption'}) during ${entry.startTime}–${entry.endTime}.`,
      });
      continue;
    }

    const clash = workingTimetable.find(
      (other) =>
        other.id !== entry.id &&
        other.room === room.name &&
        intervalsOverlap(entry.startTime, entry.endTime, other.startTime, other.endTime)
    );
    if (clash) {
      evaluations.push({
        resourceName: room.name,
        resourceType: 'room',
        eligible: false,
        selected: false,
        score: -200,
        freePeriodsLabel: freeLabel,
        reason: `Occupied by ${clash.className} ${clash.subject} (${clash.faculty}, ${clash.startTime}–${clash.endTime}).`,
      });
      continue;
    }

    if (settings.strictLabRequirement && needsLab && !isWorkingLab) {
      evaluations.push({
        resourceName: room.name,
        resourceType: 'room',
        eligible: false,
        selected: false,
        score: -150,
        freePeriodsLabel: freeLabel,
        reason: `Theory classroom — lacks lab PCs required for ${entry.subject}.`,
      });
      continue;
    }

    if (!slotCoveredByAny(liveFree, entry.startTime, entry.endTime)) {
      evaluations.push({
        resourceName: room.name,
        resourceType: 'room',
        eligible: false,
        selected: false,
        score: -100,
        freePeriodsLabel: freeLabel,
        reason: `Not available at ${entry.startTime}–${entry.endTime} (free: ${freeLabel}).`,
      });
      continue;
    }

    let score = 10;
    let kindNote = 'Compatible room';
    if (needsLab && isWorkingLab) {
      score += 100;
      kindNote = 'Equipped computer lab';
    } else if (!needsLab && room.roomKind === 'classroom') {
      score += 100;
      kindNote = 'Lecture classroom';
    } else if (!needsLab && isWorkingLab) {
      score += 20;
      kindNote = 'Lab room fallback for theory lecture';
    }

    const usedElsewhere = workingTimetable.some((t) => t.room === room.name);
    if (usedElsewhere) score += 5;

    evaluations.push({
      resourceName: room.name,
      resourceType: 'room',
      eligible: true,
      selected: false,
      score,
      freePeriodsLabel: freeLabel,
      reason: `${kindNote}, free ${formatSlots(liveFree)}, zero room collision at ${entry.startTime}–${entry.endTime}.`,
    });
  }

  evaluations.sort((a, b) => b.score - a.score);
  const best = evaluations.find((c) => c.eligible);
  if (best) best.selected = true;
  return evaluations;
}

function buildStudentNotification(
  resolutions: EntryResolution[],
  outcome: DisruptionOutcome,
  reason: string
): { message: string; title: string; severity: 'info' | 'warning' | 'urgent' } {
  if (resolutions.length === 0) {
    return {
      title: 'No Class Changes Needed',
      severity: 'info',
      message: 'No scheduled classes are affected. Timetable remains unchanged.',
    };
  }

  const lines: string[] = [];
  for (const r of resolutions) {
    const slot = formatTimeRange(r.startTime, r.endTime);
    if (r.resolved) {
      if (r.disruptionType === 'faculty') {
        lines.push(
          `[${r.className}] ${slot} ${r.subject}: Prof. ${r.afterFaculty} will take today's lecture in Room ${r.afterRoom} instead of Prof. ${r.beforeFaculty}.`
        );
      } else {
        lines.push(
          `[${r.className}] ${slot} ${r.subject} (${r.afterFaculty}): Shifted from ${r.beforeRoom} to ${r.afterRoom} due to ${reason.toLowerCase()}.`
        );
      }
    } else {
      lines.push(
        `[${r.className}] ${slot} ${r.subject}: Temporarily ON HOLD (${r.disruptedTarget} unavailable; no valid replacement found). Revised slot will be shared shortly.`
      );
    }
  }

  const anyUnresolved = resolutions.some((r) => !r.resolved);
  return {
    title: anyUnresolved
      ? 'Urgent Timetable Alert — Class Hold / Update'
      : 'Timetable Update Notice',
    severity: outcome === 'unresolvable' ? 'urgent' : anyUnresolved ? 'warning' : 'info',
    message: `ClassRescue Notice: ${lines.join(' ')}`,
  };
}

export interface RescueExecutionResult {
  record: DisruptionRecord;
  notification: StudentNotification | null;
  nextTimetable: TimetableEntry[];
  nextResources: ResourceItem[];
  modifiedEntryIds: string[];
  modifiedResourceIds: string[];
}

export function executeDisruptionRescue(
  prompt: string,
  currentTimetable: TimetableEntry[],
  currentResources: ResourceItem[],
  settings: AppSettings
): RescueExecutionResult {
  const now = new Date().toISOString();
  const disruptionId = `dis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const parsed = parseDisruptionPrompt(prompt, currentResources, currentTimetable);

  const nextTimetable: TimetableEntry[] = currentTimetable.map((e) => ({ ...e }));
  const nextResources: ResourceItem[] = currentResources.map((r) => ({
    ...r,
    freePeriods: r.freePeriods.map((s) => ({ ...s })),
    unavailableWindows: [...r.unavailableWindows],
  }));

  const modifiedEntryIds = new Set<string>();
  const modifiedResourceIds = new Set<string>();

  if (parsed.targets.length === 0) {
    const validation = validateTimetable(nextTimetable, nextResources);
    const knownFaculty = currentResources
      .filter((r) => r.type === 'faculty')
      .map((r) => r.name)
      .join(', ');
    const knownRooms = currentResources
      .filter((r) => r.type === 'room')
      .map((r) => r.name)
      .join(', ');
    return {
      record: {
        id: disruptionId,
        prompt,
        parsed,
        outcome: 'unrecognized',
        summary: `Could not identify a known faculty member or room in "${prompt}". Known faculty: ${knownFaculty}. Known rooms: ${knownRooms}.`,
        resolutions: [],
        clashChecks: validation.checks,
        allClashesPassed: validation.allPassed,
        notificationMessage: '',
        targetClasses: [],
        createdAt: now,
      },
      notification: null,
      nextTimetable,
      nextResources,
      modifiedEntryIds: [],
      modifiedResourceIds: [],
    };
  }

  const excludedSet = new Set<string>();
  for (const target of parsed.targets) {
    excludedSet.add(`${target.entityType}:${target.entityName}`);
    const res = nextResources.find(
      (r) => r.type === target.entityType && r.name === target.entityName
    );
    if (res) {
      res.unavailableWindows.push({
        start: parsed.timeWindow.startTime,
        end: parsed.timeWindow.endTime,
        reason: parsed.reason,
        disruptionId,
      });
      modifiedResourceIds.add(res.id);
    }
  }

  const affectedTasks: {
    entry: TimetableEntry;
    disruptionType: 'faculty' | 'room';
    disruptedTarget: string;
  }[] = [];

  const sortedEntries = [...nextTimetable].sort((a, b) =>
    a.startTime === b.startTime
      ? a.className.localeCompare(b.className)
      : a.startTime.localeCompare(b.startTime)
  );

  for (const entry of sortedEntries) {
    if (
      !intervalsOverlap(
        entry.startTime,
        entry.endTime,
        parsed.timeWindow.startTime,
        parsed.timeWindow.endTime
      )
    ) {
      continue;
    }
    for (const target of parsed.targets) {
      if (target.entityType === 'faculty' && entry.faculty === target.entityName) {
        affectedTasks.push({
          entry,
          disruptionType: 'faculty',
          disruptedTarget: target.entityName,
        });
      } else if (target.entityType === 'room' && entry.room === target.entityName) {
        affectedTasks.push({
          entry,
          disruptionType: 'room',
          disruptedTarget: target.entityName,
        });
      }
    }
  }

  if (affectedTasks.length === 0) {
    const validation = validateTimetable(nextTimetable, nextResources);
    const targetNames = parsed.targets.map((t) => t.entityName).join(' & ');
    return {
      record: {
        id: disruptionId,
        prompt,
        parsed,
        outcome: 'no_impact',
        summary: `No scheduled classes are affected for ${targetNames} during ${parsed.timeWindow.label}. Updated resource availability in Supabase so ${targetNames} will not be suggested in this window.`,
        resolutions: [],
        clashChecks: validation.checks,
        allClashesPassed: validation.allPassed,
        notificationMessage: '',
        targetClasses: [],
        createdAt: now,
      },
      notification: null,
      nextTimetable,
      nextResources,
      modifiedEntryIds: [],
      modifiedResourceIds: Array.from(modifiedResourceIds),
    };
  }

  const resolutions: EntryResolution[] = [];

  for (const task of affectedTasks) {
    const entry = task.entry;
    const beforeFaculty = entry.faculty;
    const beforeRoom = entry.room;

    const candidates =
      task.disruptionType === 'faculty'
        ? evaluateFacultyCandidates(
            entry,
            nextResources,
            nextTimetable,
            excludedSet,
            settings
          )
        : evaluateRoomCandidates(
            entry,
            nextResources,
            nextTimetable,
            excludedSet,
            settings
          );

    const winner = candidates.find((c) => c.selected);
    const changeId = `chg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    if (winner) {
      const winnerResource = nextResources.find(
        (r) =>
          r.type === (task.disruptionType === 'faculty' ? 'faculty' : 'room') &&
          r.name === winner.resourceName
      );

      if (task.disruptionType === 'faculty') {
        entry.originalFaculty = entry.originalFaculty ?? beforeFaculty;
        entry.faculty = winner.resourceName;
        entry.teacherId = winnerResource?.id ?? entry.teacherId;
      } else {
        entry.originalRoom = entry.originalRoom ?? beforeRoom;
        entry.room = winner.resourceName;
        entry.roomId = winnerResource?.id ?? entry.roomId;
      }
      entry.status = 'repaired';
      entry.repairReason = `${task.disruptedTarget} unavailable (${parsed.reason}) → Assigned ${winner.resourceName}: ${winner.reason}`;
      entry.lastDisruptionId = disruptionId;
      entry.updatedAt = now;
      modifiedEntryIds.add(entry.id);

      resolutions.push({
        id: changeId,
        disruptionId,
        entryId: entry.id,
        className: entry.className,
        subject: entry.subject,
        startTime: entry.startTime,
        endTime: entry.endTime,
        disruptedTarget: task.disruptedTarget,
        disruptionType: task.disruptionType,
        beforeFaculty,
        beforeRoom,
        afterFaculty: entry.faculty,
        afterRoom: entry.room,
        resolved: true,
        replacementName: winner.resourceName,
        explanation: `${winner.resourceName} selected: ${winner.reason}`,
        candidates,
        createdAt: now,
      });
    } else {
      entry.status = 'unresolvable';
      entry.repairReason = `No valid ${task.disruptionType === 'faculty' ? 'replacement teacher' : 'replacement room'} found when ${task.disruptedTarget} became unavailable (${parsed.reason}).`;
      entry.lastDisruptionId = disruptionId;
      entry.updatedAt = now;
      modifiedEntryIds.add(entry.id);

      const blockerSummary = candidates
        .filter((c) => c.resourceName !== task.disruptedTarget)
        .map((c) => `${c.resourceName} (${c.reason})`)
        .join(' ');

      resolutions.push({
        id: changeId,
        disruptionId,
        entryId: entry.id,
        className: entry.className,
        subject: entry.subject,
        startTime: entry.startTime,
        endTime: entry.endTime,
        disruptedTarget: task.disruptedTarget,
        disruptionType: task.disruptionType,
        beforeFaculty,
        beforeRoom,
        afterFaculty: beforeFaculty,
        afterRoom: beforeRoom,
        resolved: false,
        explanation: `No valid solution exists for ${entry.className} ${entry.subject} (${entry.startTime}–${entry.endTime}). Checked all candidates: ${blockerSummary}`,
        candidates,
        createdAt: now,
      });
    }
  }

  const resolvedCount = resolutions.filter((r) => r.resolved).length;
  let outcome: DisruptionOutcome;
  if (resolvedCount === resolutions.length) outcome = 'rescued';
  else if (resolvedCount > 0) outcome = 'partial';
  else outcome = 'unresolvable';

  const validation = validateTimetable(nextTimetable, nextResources);
  const targetClasses = Array.from(new Set(resolutions.map((r) => r.className)));
  const notifDraft = buildStudentNotification(resolutions, outcome, parsed.reason);

  const summary =
    outcome === 'rescued'
      ? `Rescued ${resolvedCount} affected class${resolvedCount > 1 ? 'es' : ''} with zero clashes.`
      : outcome === 'partial'
        ? `Partially rescued: ${resolvedCount} of ${resolutions.length} affected classes repaired; ${resolutions.length - resolvedCount} require manual rescheduling.`
        : `No valid replacement exists for ${resolutions.length} affected class${resolutions.length > 1 ? 'es' : ''}. Manual rescheduling or cancellation required.`;

  const record: DisruptionRecord = {
    id: disruptionId,
    prompt,
    parsed,
    outcome,
    summary,
    resolutions,
    clashChecks: validation.checks,
    allClashesPassed: validation.allPassed,
    notificationMessage: notifDraft.message,
    targetClasses,
    createdAt: now,
  };

  const notification: StudentNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    disruptionId,
    targetClasses,
    title: notifDraft.title,
    message: notifDraft.message,
    severity: notifDraft.severity,
    status: 'draft',
    channel: 'WhatsApp / SMS',
    sentAt: null,
    createdAt: now,
    updatedAt: now,
  };

  return {
    record,
    notification,
    nextTimetable,
    nextResources,
    modifiedEntryIds: Array.from(modifiedEntryIds),
    modifiedResourceIds: Array.from(modifiedResourceIds),
  };
}
