import { beforeEach, expect, it, vi } from 'vitest';
import { fetchCurrentRate } from '@/features/exchange-rates/api/api';
import { client } from '@/integrations/axios';

vi.mock('@/integrations/axios', () => ({ client: { get: vi.fn() } }));
beforeEach(() => vi.resetAllMocks());
it('treats a 204 current rate as empty', async () => {
  vi.mocked(client.get).mockResolvedValueOnce({ status: 204, data: '' });
  expect(await fetchCurrentRate()).toBeNull();
});
