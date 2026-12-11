import { expect, it } from 'vitest';
import { scheduleOffset, syncFacilities } from '@/features/dhis2/lib/policy';
import { parsePermissions } from '@/lib/permissions';

it('limits Select All to exact DHIS2 facility grants and deduplicates program grants', () => {
  const facilities = ['one', 'two', 'three'].map((id) => ({
    id,
    code: id.toUpperCase(),
    name: id,
    active: true,
  }));
  const permissions = parsePermissions([
    'MANAGE_DHIS2',
    'MANAGE_DHIS2_SUPERVISORY_NODES|one',
    'MANAGE_DHIS2_SUPERVISORY_NODES|two|p1',
    'MANAGE_DHIS2_SUPERVISORY_NODES|two|p2',
    'STOCK_ADJUST|three|p1',
  ]);
  expect(syncFacilities(permissions, facilities).map((facility) => facility.code)).toEqual([
    'ONE',
    'TWO',
  ]);
  expect(syncFacilities(parsePermissions(['MANAGE_DHIS2_SUPERVISORY_NODES']), facilities)).toEqual(
    [],
  );
});
it('converts daily, weekly and monthly schedules to legacy minute offsets', () => {
  expect(scheduleOffset('DAILY', 5, 1, 15)).toBe(75);
  expect(scheduleOffset('WEEKLY', 7, 23, 59)).toBe(10079);
  expect(scheduleOffset('MONTHLY', 30, 0, 0)).toBe(41760);
});
