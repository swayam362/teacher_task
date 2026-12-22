import {
  ParsedDisruption,
  ParsedTarget,
  ParsedTimeWindow,
  ResourceItem,
  TimetableEntry,
} from '../types/timetable';
import { fromMinutes } from './timeUtils';

const DAY_START = '08:00';
const DAY_END = '18:00';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeCollegeHour(
  hourRaw: number,
  minRaw: number,
  meridiem?: string
): string | null {
  if (Number.isNaN(hourRaw) || hourRaw < 0 || hourRaw > 23) return null;
  if (minRaw < 0 || minRaw > 59) return null;
  let hour = hourRaw;
  const mod = meridiem?.toLowerCase();
  if (mod === 'pm') {
    if (hour < 1 || hour > 12) return null;
    if (hour < 12) hour += 12;
  } else if (mod === 'am') {
    if (hour < 1 || hour > 12) return null;
    if (hour === 12) hour = 0;
  } else if (hour >= 1 && hour <= 7) {
    // College timetable hours 1..7 without am/pm mean 13:00..19:00
    hour += 12;
  }
  const mins = Math.max(0, Math.min(59, minRaw || 0));
  return `${String(hour).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function parseTimeWindow(text: string): {
  timeWindow: ParsedTimeWindow;
  note: string;
} {
  const lower = text.toLowerCase();

  // 1a. "between X and Y"
  const betweenRegex =
    /\bbetween\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s+and\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i;
  const betweenMatch = lower.match(betweenRegex);
  if (betweenMatch) {
    const start = normalizeCollegeHour(
      Number(betweenMatch[1]),
      Number(betweenMatch[2] || 0),
      betweenMatch[3]
    );
    const end = normalizeCollegeHour(
      Number(betweenMatch[4]),
      Number(betweenMatch[5] || 0),
      betweenMatch[6]
    );
    if (start && end && start < end) {
      return {
        timeWindow: {
          startTime: start,
          endTime: end,
          label: `${start}–${end}`,
          isAllDay: false,
        },
        note: `Matched explicit range "${betweenMatch[0].trim()}"`,
      };
    }
  }

  // 1b. Explicit range: "from 10 to 12", "10:00 - 12:00", "11 to 1 pm"
  const rangeRegex =
    /(?:from\s+)?\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|-|–|—|until|till)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i;
  const rangeMatch = lower.match(rangeRegex);
  if (rangeMatch) {
    const start = normalizeCollegeHour(
      Number(rangeMatch[1]),
      Number(rangeMatch[2] || 0),
      rangeMatch[3]
    );
    const end = normalizeCollegeHour(
      Number(rangeMatch[4]),
      Number(rangeMatch[5] || 0),
      rangeMatch[6]
    );
    if (start && end && start < end) {
      return {
        timeWindow: {
          startTime: start,
          endTime: end,
          label: `${start}–${end}`,
          isAllDay: false,
        },
        note: `Matched explicit range "${rangeMatch[0].trim()}"`,
      };
    }
  }

  // 2. "after 11", "post 11", "from 12", "11 onwards", "starting 11", "since 11"
  const afterRegex =
    /\b(?:after|post|from|starting(?:\s+at|\s+from)?|since)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s*onwards)?\b|\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s+onwards\b/i;
  const afterMatch = lower.match(afterRegex);
  if (afterMatch) {
    const hourStr = afterMatch[1] ?? afterMatch[4];
    const minStr = afterMatch[2] ?? afterMatch[5];
    const mod = afterMatch[3] ?? afterMatch[6];
    const start = normalizeCollegeHour(Number(hourStr), Number(minStr || 0), mod);
    if (start) {
      return {
        timeWindow: {
          startTime: start,
          endTime: DAY_END,
          label: `From ${start} onwards`,
          isAllDay: false,
        },
        note: `Matched open-ended start "${afterMatch[0].trim()}"`,
      };
    }
  }

  // 3. "before 11", "till 12", "until 12", "up to 11"
  const beforeRegex =
    /\b(?:before|till|until|up\s*to|upto)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i;
  const beforeMatch = lower.match(beforeRegex);
  if (beforeMatch) {
    const end = normalizeCollegeHour(
      Number(beforeMatch[1]),
      Number(beforeMatch[2] || 0),
      beforeMatch[3]
    );
    if (end) {
      return {
        timeWindow: {
          startTime: DAY_START,
          endTime: end,
          label: `Before ${end}`,
          isAllDay: false,
        },
        note: `Matched open-ended end "${beforeMatch[0].trim()}"`,
      };
    }
  }

  // 4. Single slot: "at 11", "11 am", "11 o'clock", "for 11"
  const singleRegex =
    /\b(?:at|for|around)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b|\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|o'clock)\b/i;
  const singleMatch = lower.match(singleRegex);
  if (singleMatch) {
    const hourStr = singleMatch[1] ?? singleMatch[4];
    const minStr = singleMatch[2] ?? singleMatch[5];
    const rawMod = singleMatch[3] ?? singleMatch[6];
    const mod = rawMod === "o'clock" ? undefined : rawMod;
    const start = normalizeCollegeHour(Number(hourStr), Number(minStr || 0), mod);
    if (start) {
      const [h, m] = start.split(':').map(Number);
      const end = fromMinutes(h * 60 + m + 60);
      return {
        timeWindow: {
          startTime: start,
          endTime: end,
          label: `${start}–${end}`,
          isAllDay: false,
        },
        note: `Matched single-period slot "${singleMatch[0].trim()}"`,
      };
    }
  }

  // 5. Default: all day ("today", "all day", or unspecified)
  return {
    timeWindow: {
      startTime: DAY_START,
      endTime: DAY_END,
      label: 'All Day (Full Schedule)',
      isAllDay: true,
    },
    note: 'No restricted time window specified — applied to full day',
  };
}

export function extractReason(text: string): string {
  const lower = text.toLowerCase();
  if (/pc|computer|system|workstation|software|network|wifi|lan/.test(lower)) {
    return 'Lab hardware / PCs not working';
  }
  if (/power|electricity|blackout|outage/.test(lower)) {
    return 'Power outage';
  }
  if (/projector|smartboard|ac|air conditioner|maintenance|repair|locked|clean/.test(lower)) {
    return 'Room maintenance / equipment issue';
  }
  if (/sick|ill|fever|medical|emergency|hospital/.test(lower)) {
    return 'Medical / emergency leave';
  }
  if (/meeting|conference|seminar|workshop|duty|exam/.test(lower)) {
    return 'Official duty / meeting';
  }
  if (/leave|absent|off/.test(lower)) {
    return 'Faculty on leave';
  }
  if (/won't be available|will not be available|not available|unavailable|busy|cancel/.test(lower)) {
    return 'Resource unavailable';
  }
  return 'Reported schedule disruption';
}

export function parseDisruptionPrompt(
  rawText: string,
  resources: ResourceItem[],
  timetable: TimetableEntry[]
): ParsedDisruption {
  const trimmed = rawText.trim();
  const parseNotes: string[] = [];

  // Collect all unique known faculty & room names from both resources and timetable
  const facultySet = new Set<string>();
  const roomSet = new Set<string>();

  for (const r of resources) {
    if (r.type === 'faculty') facultySet.add(r.name);
    else roomSet.add(r.name);
  }
  for (const entry of timetable) {
    facultySet.add(entry.faculty);
    roomSet.add(entry.room);
  }

  const targets: ParsedTarget[] = [];
  const seenKeys = new Set<string>();

  // Match faculty names (longest first to avoid partial collisions)
  const facultyNames = Array.from(facultySet).sort((a, b) => b.length - a.length);
  for (const name of facultyNames) {
    const pattern = new RegExp(
      `\\b(?:prof\\.?|dr\\.?|mr\\.?|mrs\\.?|ms\\.?)?\\s*${escapeRegex(name)}(?:\\s+(?:sir|ma'am|madam|mam))?\\b`,
      'i'
    );
    const match = trimmed.match(pattern);
    if (match) {
      const key = `faculty:${name.toLowerCase()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        targets.push({
          entityType: 'faculty',
          entityName: name,
          matchedFromText: match[0].trim(),
        });
        parseNotes.push(`Identified faculty "${name}" from "${match[0].trim()}"`);
      }
    }
  }

  // Match room / lab names (handles "Room 302", "302", "Lab 2", "Lab-2", "Lab2")
  const roomNames = Array.from(roomSet).sort((a, b) => b.length - a.length);
  for (const room of roomNames) {
    const normalized = room.trim();
    const parts = normalized.split(/\s+/);
    let pattern: RegExp;
    if (parts.length > 1) {
      // e.g. "Lab 2" -> matches "Lab 2", "Lab-2", "Lab2", "Lab no 2"
      const prefix = escapeRegex(parts[0]);
      const suffix = escapeRegex(parts.slice(1).join(''));
      pattern = new RegExp(`\\b${prefix}(?:\\s*(?:no\\.?|#|-)?\\s*)${suffix}\\b`, 'i');
    } else if (/^\d+$/.test(normalized)) {
      // e.g. "302" -> matches "Room 302", "Rm 302", "Room no 302", or standalone 3-digit "302"
      pattern = new RegExp(
        `(?:\\b(?:room|rm|classroom|hall)(?:\\s*no\\.?)?\\s*)?\\b${escapeRegex(normalized)}\\b`,
        'i'
      );
    } else {
      pattern = new RegExp(`\\b${escapeRegex(normalized)}\\b`, 'i');
    }

    const match = trimmed.match(pattern);
    if (match) {
      const key = `room:${room.toLowerCase()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        targets.push({
          entityType: 'room',
          entityName: room,
          matchedFromText: match[0].trim(),
        });
        parseNotes.push(`Identified room/lab "${room}" from "${match[0].trim()}"`);
      }
    }
  }

  // Strip identified room/faculty tokens before extracting time windows so numbers like "Lab 2" never collide with hours.
  let timeInput = trimmed;
  for (const t of targets) {
    timeInput = timeInput.replace(new RegExp(escapeRegex(t.matchedFromText), 'gi'), ' ');
  }

  const { timeWindow, note } = parseTimeWindow(timeInput);
  parseNotes.push(note);

  const reason = extractReason(trimmed);
  const hasExplicitAction =
    /leave|absent|unavailable|not available|won't|will not|broken|not working|issue|outage|down|maintenance|busy|cancel|off|problem/.test(
      trimmed.toLowerCase()
    );

  let confidence: 'high' | 'medium' | 'low' = 'low';
  if (targets.length > 0 && hasExplicitAction) {
    confidence = 'high';
  } else if (targets.length > 0) {
    confidence = 'medium';
  }

  return {
    rawText: trimmed,
    targets,
    timeWindow,
    reason,
    confidence,
    parseNotes,
  };
}
