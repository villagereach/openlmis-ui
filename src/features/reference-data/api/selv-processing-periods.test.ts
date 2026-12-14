import { beforeEach, expect, it, vi } from 'vitest';
import { fetchProcessingPeriods } from '@/features/reference-data/api/api';
import { processingPeriodsOptions } from '@/features/reference-data/api/queries';
import { client } from '@/integrations/axios';

vi.mock('@/integrations/axios', () => ({ client: { get: vi.fn() } }));
vi.mock('@/lib/session-scope', () => ({ getSessionScope: () => 1, assertSessionScope: vi.fn() }));

beforeEach(() => vi.resetAllMocks());

it.each([{ processingScheduleId: 'schedule' }, { endDate: '2026-12-11' }])(
  'reads every page of the filtered periods: %j',
  async (filter) => {
    const get = vi.mocked(client.get);
    get.mockResolvedValueOnce({ data: { content: [{ id: 'first' }], totalPages: 2 } });
    get.mockResolvedValueOnce({ data: { content: [{ id: 'second' }], totalPages: 2 } });
    expect(await fetchProcessingPeriods(filter)).toEqual([{ id: 'first' }, { id: 'second' }]);
    expect(get).toHaveBeenNthCalledWith(1, '/processingPeriods', {
      params: { ...filter, size: 9999, page: 0 },
    });
    expect(get).toHaveBeenNthCalledWith(2, '/processingPeriods', {
      params: { ...filter, size: 9999, page: 1 },
    });
  },
);

it('keeps schedule and end date lookups in separate cache entries', () => {
  expect(processingPeriodsOptions({ processingScheduleId: 'same' }).queryKey).not.toEqual(
    processingPeriodsOptions({ endDate: 'same' }).queryKey,
  );
});
