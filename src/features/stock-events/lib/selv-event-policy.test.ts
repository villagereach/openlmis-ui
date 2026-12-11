import { expect, it } from 'vitest';
import type { EventLine } from '@/features/stock-events/lib/event-form';
import {
  isHomeEventPair,
  lockEventLineReasons,
  lockedReasonAssignments,
} from '@/features/stock-events/lib/selv-event-policy';

it('keeps device behavior only for a home facility and a home stock program', () => {
  const home = { id: 'home', supportedPrograms: [{ id: 'stock' }] };
  const programs = [{ id: 'stock', code: 'S', name: 'Stock' }];
  const grants = [{ facilityId: 'home', programId: 'stock' }];
  const sources = { homeFacility: home, programs, grants };
  expect(isHomeEventPair(sources, 'home', 'stock')).toBe(true);
  expect(isHomeEventPair(sources, 'other', 'stock')).toBe(false);
  expect(isHomeEventPair(sources, 'home', 'unsupported')).toBe(false);
  expect(isHomeEventPair({ ...sources, grants: [] }, 'home', 'stock')).toBe(false);
});

it('locks editable lines to the default and preserves comments and unchanged identities', () => {
  const line = { reasonId: 'old', reasonFreeText: 'Keep this explanation' } as EventLine;
  const lines = [line];
  expect(lockEventLineReasons(lines, 'default')).toEqual([{ ...line, reasonId: 'default' }]);
  expect(lockEventLineReasons(lines, undefined)).toBe(lines);
  const locked = lockEventLineReasons(lines, 'default');
  expect(lockEventLineReasons(locked, 'default')).toBe(locked);
});

it('offers only the configured reason and keeps comments available without changing its record', () => {
  const reason = {
    id: 'configured',
    name: 'Configured',
    reasonType: 'DEBIT',
    reasonCategory: 'TRANSFER',
    isFreeTextAllowed: false,
    tags: [],
  };
  expect(lockedReasonAssignments(reason)).toEqual([
    { id: 'configured', hidden: false, reason: { ...reason, isFreeTextAllowed: true } },
  ]);
  expect(reason.isFreeTextAllowed).toBe(false);
});
