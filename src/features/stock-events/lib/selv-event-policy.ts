import type { Reason, ValidReasonAssignment } from '@/features/reference-data/lib/types';
import type { EventLine } from '@/features/stock-events/lib/event-form';
import { getDefaultIssueReasonId, getDefaultReceiveReasonId } from '@/lib/runtime-config';
import { homeStockPrograms } from '@/lib/stock-programs';

export function isHomeEventPair(
  sources: Parameters<typeof homeStockPrograms>[0],
  facilityId: string,
  programId: string,
) {
  return (
    sources.homeFacility?.id === facilityId &&
    homeStockPrograms(sources).some((program) => program.id === programId)
  );
}

export function configuredEventReasonId(kind: string) {
  return kind === 'issue'
    ? getDefaultIssueReasonId()
    : kind === 'receive'
      ? getDefaultReceiveReasonId()
      : undefined;
}

export function configuredEventReasonIds() {
  return [
    ...new Set(
      [getDefaultIssueReasonId(), getDefaultReceiveReasonId()].filter((id): id is string => !!id),
    ),
  ];
}

export function lockEventLineReasons(lines: EventLine[], reasonId: string | undefined) {
  if (!reasonId || lines.every((line) => line.reasonId === reasonId)) return lines;
  return lines.map((line) => (line.reasonId === reasonId ? line : { ...line, reasonId }));
}

export function lockedReasonAssignments(reason: Reason): ValidReasonAssignment[] {
  return [{ id: reason.id, hidden: false, reason: { ...reason, isFreeTextAllowed: true } }];
}
