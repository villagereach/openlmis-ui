import { beforeEach, expect, it, vi } from 'vitest';
import {
  createExchangeRate,
  fetchCurrentRate,
  fetchExchangeRates,
} from '@/features/exchange-rates/api/api';
import { client } from '@/integrations/axios';

vi.mock('@/integrations/axios', () => ({ client: { get: vi.fn(), post: vi.fn() } }));
beforeEach(() => vi.resetAllMocks());
it('treats a 204 current rate as empty and retains history order', async () => {
  vi.mocked(client.get).mockResolvedValueOnce({ status: 204, data: '' });
  expect(await fetchCurrentRate()).toBeNull();
  const rates = [
    { rate: 65, validFrom: 'new' },
    { rate: 64, validFrom: 'old' },
  ];
  vi.mocked(client.get).mockResolvedValueOnce({ data: rates });
  expect(await fetchExchangeRates()).toEqual(rates);
  expect(client.get).toHaveBeenNthCalledWith(1, '/exchangeRates/current');
  expect(client.get).toHaveBeenNthCalledWith(2, '/exchangeRates');
});
it('posts only the numeric rate', async () => {
  await createExchangeRate(64.25);
  expect(client.post).toHaveBeenCalledWith('/exchangeRates', { rate: 64.25 });
});
