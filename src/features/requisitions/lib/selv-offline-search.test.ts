import { expect, it, vi } from 'vitest';
import type { RequisitionCopy } from '@/features/requisitions/lib/offline-copies';
import { localApprovals, searchCopies } from '@/features/requisitions/lib/offline-search';

vi.mock('@/features/requisitions/lib/offline-access', () => ({
  readRequisitionAccess: vi.fn(async () => ({})),
  mayApproveSavedCopy: () => true,
  mayViewCopy: () => true,
}));
vi.mock('@/features/requisitions/lib/offline-copies', () => ({ readCopies: vi.fn() }));

import { readCopies } from '@/features/requisitions/lib/offline-copies';

const copy = (id: string, facility: string, period: string) =>
  ({
    id,
    userId: 'u',
    formatVersion: 1,
    generation: 0,
    revision: 1,
    fetchedAt: 1,
    summary: {
      id,
      emergency: false,
      status: 'AUTHORIZED',
      facility: { id: facility },
      program: { id: 'program' },
      processingPeriod: { id: period },
    },
  }) as RequisitionCopy;
const copies = [copy('a', 'f1', 'p1'), copy('b', 'f2', 'p1'), copy('c', 'f1', 'p2')];
it('searches saved requisitions without a facility, retaining explicit facility scope', () => {
  const query = { page: 0, size: 10, sort: ['createdDate,desc'] };
  expect(searchCopies(copies, query, 'UTC').map(({ id }) => id)).toEqual(['a', 'b', 'c']);
  expect(searchCopies(copies, { ...query, facility: 'f2' }, 'UTC').map(({ id }) => id)).toEqual([
    'b',
  ]);
});
it('filters approvals by facility and period before paging with the same server scope', async () => {
  vi.mocked(readCopies).mockResolvedValue(copies);
  expect(
    await localApprovals({ program: 'program', facility: 'f1', processingPeriod: 'p1' }),
  ).toMatchObject({ content: [copies[0].summary], totalElements: 1 });
  expect(await localApprovals({ program: 'program', processingPeriod: 'p1' })).toMatchObject({
    content: [copies[0].summary, copies[1].summary],
    totalElements: 2,
  });
});
