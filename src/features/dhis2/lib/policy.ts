import type { MinimalFacility } from '@/features/reference-data/lib/types';
import type { Permissions } from '@/lib/permissions';
import { RIGHTS } from '@/lib/rights';

export function syncFacilities(permissions: Permissions, facilities: readonly MinimalFacility[]) {
  const ids = new Set(
    [...permissions.grants, ...(permissions.facilityGrants ?? [])]
      .filter((grant) => grant.right === RIGHTS.manageDhis2SupervisoryNodes)
      .map((grant) => grant.facilityId),
  );
  return facilities.filter((facility) => ids.has(facility.id) && facility.code.trim());
}
export function scheduleOffset(frequency: string, day: number, hour: number, minute: number) {
  return (frequency === 'DAILY' ? 0 : (day - 1) * 1440) + hour * 60 + minute;
}
export const INDICATORS = [
  'Opening Balance',
  'Received',
  'Closing Balance',
  'Negative Adjustments',
  'Positive Adjustments',
];
export const INDICATOR_KEYS = [
  'dhis2.opening-balance',
  'dhis2.received',
  'dhis2.closing-balance',
  'dhis2.negative-adjustments',
  'dhis2.positive-adjustments',
] as const;
