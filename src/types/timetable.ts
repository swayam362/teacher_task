export interface TimeSlot {
  start: string; // HH:MM 24h
  end: string;   // HH:MM 24h
}

export type EntryStatus = 'scheduled' | 'repaired' | 'affected' | 'unresolvable';

export interface TimetableEntry {
  id: string;
  startTime: string;
  endTime: string;
  className: string;
  subject: string;
  teacherId: string | null;
  faculty: string;
  roomId: string | null;
  room: string;
  requiresLab: boolean;
  status: EntryStatus;
  originalFaculty: string | null;
  originalRoom: string | null;
  repairReason: string | null;
  lastDisruptionId: string | null;
  createdAt?: string;
  updatedAt: string;
}

export type ResourceType = 'faculty' | 'room';
export type RoomKind = 'classroom' | 'lab';

export interface UnavailableWindow {
  start: string;
  end: string;
  reason: string;
  disruptionId: string;
}

export interface ResourceItem {
  id: string;
  name: string;
  type: ResourceType;
  department?: string;
  roomKind?: RoomKind;
  capacity?: number;
  hasPcs?: boolean;
  subjects?: string[];
  secondarySubjects?: string[];
  freePeriods: TimeSlot[];
  unavailableWindows: UnavailableWindow[];
}

export type DisruptionEntityType = 'faculty' | 'room';

export interface ParsedTarget {
  entityType: DisruptionEntityType;
  entityName: string;
  matchedFromText: string;
}

export interface ParsedTimeWindow {
  startTime: string;
  endTime: string;
  label: string;
  isAllDay: boolean;
}

export interface ParsedDisruption {
  rawText: string;
  targets: ParsedTarget[];
  timeWindow: ParsedTimeWindow;
  reason: string;
  confidence: 'high' | 'medium' | 'low';
  parseNotes: string[];
}

export interface CandidateEvaluation {
  resourceName: string;
  resourceType: ResourceType;
  eligible: boolean;
  selected: boolean;
  score: number;
  freePeriodsLabel: string;
  reason: string;
}

export interface ClashCheckItem {
  rule: string;
  passed: boolean;
  detail: string;
}

export interface EntryResolution {
  id: string;
  disruptionId: string;
  entryId: string;
  className: string;
  subject: string;
  startTime: string;
  endTime: string;
  disruptedTarget: string;
  disruptionType: DisruptionEntityType;
  beforeFaculty: string;
  beforeRoom: string;
  afterFaculty: string;
  afterRoom: string;
  resolved: boolean;
  replacementName?: string;
  explanation: string;
  candidates: CandidateEvaluation[];
  createdAt: string;
}

export type DisruptionOutcome =
  | 'rescued'
  | 'partial'
  | 'unresolvable'
  | 'no_impact'
  | 'unrecognized';

export interface DisruptionRecord {
  id: string;
  prompt: string;
  parsed: ParsedDisruption;
  outcome: DisruptionOutcome;
  summary: string;
  resolutions: EntryResolution[];
  clashChecks: ClashCheckItem[];
  allClashesPassed: boolean;
  notificationMessage: string;
  targetClasses: string[];
  createdAt: string;
}

export interface StudentNotification {
  id: string;
  disruptionId: string | null;
  targetClasses: string[];
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'urgent';
  status: 'draft' | 'sent';
  channel: 'WhatsApp / SMS' | 'Notice Board' | 'Email';
  sentAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface AppSettings {
  strictLabRequirement: boolean;
  strictSubjectMatch: boolean;
  coordinatorName: string;
  departmentName: string;
  collegeDayStart: string;
  collegeDayEnd: string;
}

export type PersistenceStatus = 'loading' | 'connected' | 'setup_required' | 'error';

export interface PersistenceState {
  status: PersistenceStatus;
  errorTitle?: string;
  errorMessage?: string;
  lastSyncedAt?: string;
}
