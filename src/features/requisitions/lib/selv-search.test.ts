import { expect, it } from 'vitest';
import {
  approvalScope,
  approvalSearchSchema,
  toApprovalQuery,
} from '@/features/requisitions/lib/approval-search';
import {
  requisitionSearchSchema,
  toRequisitionQuery,
} from '@/features/requisitions/lib/search-facilities';

const id = '13037147-1769-4735-90a7-b9b310d128b8';
it('searches requisitions across facilities and keeps an explicit scope', () => {
  expect(toRequisitionQuery(requisitionSearchSchema.parse({})).facility).toBeUndefined();
  expect(toRequisitionQuery(requisitionSearchSchema.parse({ facility: id })).facility).toBe(id);
});
it('sends approval facility and period, keeps schedule local and resets selection scope', () => {
  const search = approvalSearchSchema.parse({
    facility: id,
    processingPeriod: id,
    processingScheduleId: id,
  });
  expect(toApprovalQuery(search)).toMatchObject({ facility: id, processingPeriod: id });
  expect(toApprovalQuery(search)).not.toHaveProperty('processingScheduleId');
  expect(approvalScope(search)).not.toBe(approvalScope({}));
  expect(approvalScope({ facility: id })).not.toBe(approvalScope({ processingPeriod: id }));
  expect(approvalSearchSchema.parse({ facility: 'bad', processingPeriod: 'bad' })).toEqual({});
});
