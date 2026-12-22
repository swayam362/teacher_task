import { TimeSlot } from '../types/timetable';

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function fromMinutes(mins: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, mins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${start}–${end}`;
}

export function formatSlots(slots: TimeSlot[]): string {
  if (slots.length === 0) return 'None';
  return slots.map((s) => formatTimeRange(s.start, s.end)).join(', ');
}

export function intervalsOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  const s1 = toMinutes(aStart);
  const e1 = toMinutes(aEnd);
  const s2 = toMinutes(bStart);
  const e2 = toMinutes(bEnd);
  return Math.max(s1, s2) < Math.min(e1, e2);
}

export function intervalContains(
  outerStart: string,
  outerEnd: string,
  innerStart: string,
  innerEnd: string
): boolean {
  return toMinutes(outerStart) <= toMinutes(innerStart) && toMinutes(outerEnd) >= toMinutes(innerEnd);
}

export function slotCoveredByAny(
  candidates: TimeSlot[],
  targetStart: string,
  targetEnd: string
): boolean {
  return candidates.some((slot) => intervalContains(slot.start, slot.end, targetStart, targetEnd));
}

export function mergeSlots(slots: TimeSlot[]): TimeSlot[] {
  if (slots.length === 0) return [];
  const sorted = [...slots]
    .map((s) => ({ start: toMinutes(s.start), end: toMinutes(s.end) }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start);

  if (sorted.length === 0) return [];
  const merged: { start: number; end: number }[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push(curr);
    }
  }
  return merged.map((m) => ({
    start: fromMinutes(m.start),
    end: fromMinutes(m.end),
  }));
}

export function subtractIntervals(base: TimeSlot[], blocked: TimeSlot[]): TimeSlot[] {
  let remaining = mergeSlots(base).map((s) => ({
    start: toMinutes(s.start),
    end: toMinutes(s.end),
  }));

  for (const b of blocked) {
    const bStart = toMinutes(b.start);
    const bEnd = toMinutes(b.end);
    if (bEnd <= bStart) continue;

    const next: { start: number; end: number }[] = [];
    for (const seg of remaining) {
      if (bEnd <= seg.start || bStart >= seg.end) {
        next.push(seg);
      } else {
        if (bStart > seg.start) {
          next.push({ start: seg.start, end: bStart });
        }
        if (bEnd < seg.end) {
          next.push({ start: bEnd, end: seg.end });
        }
      }
    }
    remaining = next;
  }

  return remaining.map((r) => ({
    start: fromMinutes(r.start),
    end: fromMinutes(r.end),
  }));
}
