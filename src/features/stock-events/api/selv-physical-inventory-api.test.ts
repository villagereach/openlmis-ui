import { beforeEach, expect, it, vi } from 'vitest';
import {
  deactivateInventoryStockCards,
  fetchExistingInventoryLotCodes,
  fetchPhysicalInventoryHistory,
} from '@/features/stock-events/api/physical-inventory-api';
import { client } from '@/integrations/axios';

vi.mock('@/integrations/axios', () => ({ client: { get: vi.fn(), post: vi.fn() } }));
beforeEach(() => vi.clearAllMocks());

it('reads history for the selected pair without restricting to drafts', async () => {
  const history = [{ id: 'submitted', isDraft: false, occurredDate: '2026-12-10' }];
  vi.mocked(client.get).mockResolvedValue({ data: history });
  expect(await fetchPhysicalInventoryHistory({ programId: 'p', facilityId: 'f' })).toEqual(history);
  expect(client.get).toHaveBeenCalledWith('/physicalInventories', {
    params: { program: 'p', facility: 'f' },
  });
});

it('posts one atomic array of stock card ids', async () => {
  await deactivateInventoryStockCards(['a', 'b']);
  expect(client.post).toHaveBeenCalledWith('/stockCards/deactivate', ['a', 'b']);
});

it('checks distinct new codes with repeated exactCode parameters and returns matching codes', async () => {
  vi.mocked(client.get).mockResolvedValue({ data: { content: [{ lotCode: 'CODE' }], last: true } });
  expect(await fetchExistingInventoryLotCodes(['CODE', 'OTHER', 'CODE'])).toEqual(['CODE']);
  expect(client.get).toHaveBeenCalledWith('/lots', {
    params: { exactCode: ['CODE', 'OTHER'] },
    paramsSerializer: { indexes: null },
  });
});

it('does not request the lot catalog without typed new lots', async () => {
  expect(await fetchExistingInventoryLotCodes([])).toEqual([]);
  expect(client.get).not.toHaveBeenCalled();
});
