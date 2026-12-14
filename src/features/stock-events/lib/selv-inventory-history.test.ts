import { expect, it } from 'vitest';
import type { PhysicalInventoryHistory } from '@/features/stock-events/lib/physical-inventory-types';
import { inventoryHistoryRows } from '@/features/stock-events/lib/selv-inventory-history';

const entry = (id: string, isDraft: boolean, occurredDate?: string): PhysicalInventoryHistory => ({
  id,
  isDraft,
  occurredDate,
  facilityId: 'f',
  programId: 'p',
  lineItems: [],
});
it('offers Start before submitted inventories, newest first', () => {
  expect(
    inventoryHistoryRows([
      entry('old', false, '2026-01-01'),
      entry('new', false, '2026-12-01'),
    ]).map((row) => row?.id ?? 'start'),
  ).toEqual(['start', 'new', 'old']);
});
it('offers Continue for the current draft without another starter', () => {
  expect(
    inventoryHistoryRows([entry('old', false, '2026-01-01'), entry('draft', true)]).map(
      (row) => row?.id ?? 'start',
    ),
  ).toEqual(['draft', 'old']);
});
it('offers Start for a program without history', () => {
  expect(inventoryHistoryRows([])).toEqual([null]);
});
