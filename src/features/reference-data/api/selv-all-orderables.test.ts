import { QueryClient } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { fetchOrderables } from '@/features/reference-data/api/api';
import { allOrderablesOptions } from '@/features/reference-data/api/queries';

vi.mock('@/features/reference-data/api/api', () => ({ fetchOrderables: vi.fn() }));
it('includes products after the first page in the name-based DHIS2 mapping lookup', async () => {
  const first = {
    id: 'first',
    fullProductName: 'First Product',
    productCode: 'F',
    description: null,
    netContent: 1,
  };
  const last = {
    id: 'last',
    fullProductName: 'Last Product',
    productCode: 'L',
    description: null,
    netContent: 1,
  };
  vi.mocked(fetchOrderables)
    .mockResolvedValueOnce({
      content: [first],
      totalPages: 2,
      totalElements: 2,
      number: 0,
      size: 100,
    })
    .mockResolvedValueOnce({
      content: [last],
      totalPages: 2,
      totalElements: 2,
      number: 1,
      size: 100,
    });
  const cache = new QueryClient();
  expect(await cache.fetchQuery(allOrderablesOptions())).toEqual([first, last]);
  expect(fetchOrderables).toHaveBeenLastCalledWith({ page: 1, size: 100 });
});
