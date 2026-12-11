import { expect, it } from 'vitest';
import type { Orderable } from '@/features/reference-data/lib/types';
import {
  type SelvRequisitionSummary,
  summarizeDistricts,
  summaryIdentities,
} from '@/features/requisitions/lib/selv-batch-summary';

it('prices each version separately, totals districts and keeps absent products blank', () => {
  const summary: SelvRequisitionSummary = {
    program: { id: 'p' },
    processingPeriod: { id: 'period' },
    districtRequisitionIds: { North: ['r'], South: ['s'] },
    districtSupervisoryNodeIds: { North: ['n'], South: ['s'] },
    lineItems: [
      {
        orderable: { id: 'product' },
        districtSummaries: {
          North: {
            orderableVersions: [
              { versionNumber: 1, stockOnHand: 3, requestedQuantity: 8, packsToShip: 2 },
              { versionNumber: 2, stockOnHand: 5, requestedQuantity: 6, packsToShip: 3 },
            ],
          },
        },
      },
    ],
  };
  const products = [1, 2].map((versionNumber) => ({
    id: 'product',
    productCode: `V${versionNumber}`,
    fullProductName: 'Vaccine',
    meta: { versionNumber },
    programs: [{ programId: 'p', pricePerPack: versionNumber * 10 }],
  })) as Orderable[];
  expect(summaryIdentities(summary)).toEqual([
    { id: 'product', versionNumber: 1 },
    { id: 'product', versionNumber: 2 },
  ]);
  const result = summarizeDistricts(summary, products);
  expect(result.rows[0].product.productCode).toBe('V2');
  expect(result.rows[0].districts.North).toEqual({
    stockOnHand: 8,
    requestedQuantity: 14,
    cost: 80,
  });
  expect(result.rows[0].districts.South).toBeUndefined();
  expect(result.districtCosts).toEqual({ North: 80, South: 0 });
  expect(result.cost).toBe(80);
});
