import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Info,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { DisruptionOutcome, EntryStatus } from '../types/timetable';

export function EntryStatusBadge({ status }: { status: EntryStatus }) {
  switch (status) {
    case 'repaired':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Repaired
        </span>
      );
    case 'affected':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20">
          <AlertTriangle className="h-3.5 w-3.5" />
          Affected
        </span>
      );
    case 'unresolvable':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20">
          <ShieldAlert className="h-3.5 w-3.5" />
          Unavailable / No Solution
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-600/15">
          <Clock className="h-3.5 w-3.5 text-blue-600" />
          Scheduled
        </span>
      );
  }
}

export function OutcomeBadge({ outcome }: { outcome: DisruptionOutcome }) {
  switch (outcome) {
    case 'rescued':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
          <Sparkles className="h-3.5 w-3.5" />
          Rescued Cleanly
        </span>
      );
    case 'partial':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20">
          <AlertTriangle className="h-3.5 w-3.5" />
          Partial Rescue
        </span>
      );
    case 'unresolvable':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20">
          <AlertCircle className="h-3.5 w-3.5" />
          No Valid Solution
        </span>
      );
    case 'no_impact':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-600/20">
          <Info className="h-3.5 w-3.5" />
          No Classes Affected
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-600/15">
          <HelpCircle className="h-3.5 w-3.5" />
          Needs Clarification
        </span>
      );
  }
}
