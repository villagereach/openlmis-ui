import { z } from 'zod';
import type { Orderable } from '@/features/reference-data/lib/types';
import { approvalSearchSchema } from '@/features/requisitions/lib/approval-search';

export const selvBatchSearchSchema = z.object({
  program: z.uuid().optional().catch(undefined),
  processingPeriod: z.uuid().optional().catch(undefined),
});
export const selvDistrictSearchSchema = approvalSearchSchema.extend({
  district: z.string().catch(''),
});
export type SelvDistrictSearch = z.infer<typeof selvDistrictSearchSchema>;
export type SelvRequisitionSummary = {
  program: { id: string; name?: string };
  processingPeriod: { id: string; name?: string };
  districtRequisitionIds: Record<string, string[]>;
  districtSupervisoryNodeIds: Record<string, string[]>;
  lineItems: {
    orderable: { id: string };
    districtSummaries: Record<
      string,
      {
        orderableVersions: {
          versionNumber: number;
          stockOnHand: number;
          requestedQuantity: number;
          packsToShip: number;
        }[];
      }
    >;
  }[];
};
export function summaryIdentities(summary: SelvRequisitionSummary) {
  const identities = new Map<string, { id: string; versionNumber: number }>();
  for (const line of summary.lineItems)
    for (const district of Object.values(line.districtSummaries))
      for (const { versionNumber } of district.orderableVersions)
        identities.set(`${line.orderable.id}:${versionNumber}`, {
          id: line.orderable.id,
          versionNumber,
        });
  return [...identities.values()];
}
export function summaryIds(summary: SelvRequisitionSummary, district?: string) {
  return [
    ...new Set(
      district === undefined
        ? Object.values(summary.districtRequisitionIds).flat()
        : (summary.districtRequisitionIds[district] ?? []),
    ),
  ];
}
export function summarizeDistricts(
  summary: SelvRequisitionSummary,
  products: readonly Orderable[],
) {
  const versions = new Map(products.map((p) => [`${p.id}:${p.meta?.versionNumber}`, p]));
  const districts = Object.keys(summary.districtRequisitionIds);
  const districtCosts = Object.fromEntries(districts.map((district) => [district, 0]));
  const rows = summary.lineItems.map((line) => {
    const candidates = products.filter((p) => p.id === line.orderable.id);
    const product = candidates.reduce<Orderable | undefined>(
      (latest, p) =>
        !latest || (p.meta?.versionNumber ?? 0) > (latest.meta?.versionNumber ?? 0) ? p : latest,
      undefined,
    );
    if (!product) throw new Error('Missing summary product');
    const cells = Object.fromEntries(
      Object.entries(line.districtSummaries).map(([district, value]) => {
        const total = { stockOnHand: 0, requestedQuantity: 0, cost: 0 };
        for (const version of value.orderableVersions) {
          const orderable = versions.get(`${line.orderable.id}:${version.versionNumber}`);
          if (!orderable) throw new Error('Missing summary product version');
          const price =
            orderable.programs?.find((p) => p.programId === summary.program.id)?.pricePerPack ?? 0;
          total.stockOnHand += version.stockOnHand ?? 0;
          total.requestedQuantity += version.requestedQuantity ?? 0;
          total.cost += (version.packsToShip ?? 0) * price;
        }
        districtCosts[district] = (districtCosts[district] ?? 0) + total.cost;
        return [district, total];
      }),
    );
    const total = Object.values(cells).reduce(
      (sum, cell) => ({
        stockOnHand: sum.stockOnHand + cell.stockOnHand,
        requestedQuantity: sum.requestedQuantity + cell.requestedQuantity,
        cost: sum.cost + cell.cost,
      }),
      { stockOnHand: 0, requestedQuantity: 0, cost: 0 },
    );
    return { product, districts: cells, total };
  });
  return {
    districts,
    rows,
    districtCosts,
    cost: Object.values(districtCosts).reduce((a, b) => a + b, 0),
  };
}
