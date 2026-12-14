import { beforeEach, expect, it, vi } from 'vitest';
import { fetchOrderPdf } from '@/features/orders/api/api';
import { fetchRequisitionReport } from '@/features/requisitions/api/api';
import { client } from '@/integrations/axios';

vi.mock('@/integrations/axios', () => ({ client: { get: vi.fn() } }));
beforeEach(() => vi.resetAllMocks());

it('prints requisitions through the SELV extension without any query', async () => {
  const pdf = new Blob(['pdf']);
  vi.mocked(client.get).mockResolvedValue({ data: pdf });
  await expect(fetchRequisitionReport('r', { showInDoses: true, lang: 'pt' })).resolves.toBe(pdf);
  expect(client.get).toHaveBeenCalledWith('/reports/requisitions/r/print', {
    params: undefined,
    responseType: 'blob',
  });
});

it('prints orders through the SELV template with the order identifier', async () => {
  const pdf = new Blob(['pdf']);
  vi.mocked(client.get).mockResolvedValue({ data: pdf });
  await expect(fetchOrderPdf('order', 'pt')).resolves.toBe(pdf);
  expect(client.get).toHaveBeenCalledWith(
    '/reports/templates/common/a32c5b59-a102-46c4-9ecc-2b56d985a12c/pdf?orderId=order&lang=pt',
    { params: undefined, responseType: 'blob' },
  );
});
