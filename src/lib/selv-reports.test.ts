import { expect, it } from 'vitest';
import { selvReportUrl } from '@/lib/selv-reports';

it('builds the seeded SELV template URLs with their report-specific identifiers', () => {
  expect(selvReportUrl('stockOnHand', { programId: 'p', facilityId: 'f' })).toBe(
    '/reports/templates/common/7d37ec81-a24d-402c-bd2d-3e37f43d7c2d/pdf?programId=p&facilityId=f',
  );
  expect(selvReportUrl('stockCard', { stockCardId: 'card' })).toBe(
    '/reports/templates/common/e67b09ad-4cc6-4fd7-83f8-f33e7aea060a/pdf?stockCardId=card',
  );
  expect(selvReportUrl('physicalInventory', { physInventoryId: 'inventory' })).toBe(
    '/reports/templates/common/968b4abc-ea64-4285-9f46-64544d8af37e/pdf?physInventoryId=inventory',
  );
  expect(selvReportUrl('order', { orderId: 'order' })).toBe(
    '/reports/templates/common/a32c5b59-a102-46c4-9ecc-2b56d985a12c/pdf?orderId=order',
  );
  expect(selvReportUrl('proofOfDelivery', { orderId: 'pod & id', lang: 'pt' })).toBe(
    '/reports/templates/common/2db2b18e-ceff-4d24-b20b-5a232608f8a4/pdf?orderId=pod+%26+id&lang=pt',
  );
});
