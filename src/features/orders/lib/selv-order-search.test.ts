import { expect, it } from 'vitest';
import { toOrderParams, viewOrdersSearchSchema } from '@/features/orders/lib/order-search';
import { podSearchSchema, toPodParams } from '@/features/orders/lib/pod-search';
import { POD_STATUSES } from '@/lib/order-status';

const id = '13037147-1769-4735-90a7-b9b310d128b8';
it('sends a period but never a schedule and accepts Creating for View Orders', () => {
  const search = viewOrdersSearchSchema.parse({
    processingScheduleId: id,
    processingPeriodId: id,
    status: 'creating',
  });
  expect(toOrderParams(search)).toMatchObject({ processingPeriodId: id, status: ['CREATING'] });
  expect(toOrderParams(search)).not.toHaveProperty('processingScheduleId');
});
it('keeps the five PoD defaults and maps explicit status, dates and status sort', () => {
  expect(toPodParams(podSearchSchema.parse({})).status).toEqual(POD_STATUSES);
  expect(toPodParams(podSearchSchema.parse({ status: 'ORDERED' })).status).toEqual(POD_STATUSES);
  for (const dir of ['asc', 'desc']) {
    expect(
      toPodParams(
        podSearchSchema.parse({
          status: 'shipped',
          periodStart: '2026-01-01',
          periodEnd: '2026-02-01',
          processingPeriodId: id,
          sort: 'status',
          dir,
        }),
      ),
    ).toMatchObject({
      status: ['SHIPPED'],
      periodStartDate: '2026-01-01',
      periodEndDate: '2026-02-01',
      processingPeriodId: id,
      sort: [`status,${dir}`, 'createdDate,desc', 'id,asc'],
    });
  }
  expect(
    podSearchSchema.parse({ processingPeriodId: 'bad', periodStart: 'bad', sort: 'bad' }),
  ).toEqual({});
});
