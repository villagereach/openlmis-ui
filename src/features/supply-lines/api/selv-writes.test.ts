import { beforeEach, expect, it, vi } from 'vitest';
import { deleteSupplyLine, saveSupplyLine } from '@/features/supply-lines/api/api';
import { client } from '@/integrations/axios';

vi.mock('@/integrations/axios', () => ({
  client: { post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
beforeEach(() => vi.resetAllMocks());
it('creates, updates and deletes through the supply line endpoints', async () => {
  const body = {
    program: { id: 'p' },
    supervisoryNode: { id: 'n' },
    supplyingFacility: { id: 'f' },
    description: 'Route',
  };
  await saveSupplyLine(body);
  await saveSupplyLine(body, 'line');
  await deleteSupplyLine('line');
  expect(client.post).toHaveBeenCalledWith('/supplyLines', body);
  expect(client.put).toHaveBeenCalledWith('/supplyLines/line', body);
  expect(client.delete).toHaveBeenCalledWith('/supplyLines/line');
});
