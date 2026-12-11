import { expect, it } from 'vitest';
import { shipmentLotsOptions, shipmentSavedProductsOptions } from '@/features/orders/api/queries';
import { buildShipmentLines, shipmentGroups } from '@/features/orders/lib/shipment-lines';
import type { ShipmentSavedLine } from '@/features/orders/lib/shipment-types';

it('offers only stocked lots while retaining zero-filled saved lots without stock', () => {
  const product = { id: 'p', netContent: 10, meta: { versionNumber: 1 } };
  const saved = {
    orderable: { id: 'p', versionNumber: 1 },
    lot: { id: 'saved' },
    quantityShipped: 0,
  };
  const lines = buildShipmentLines({
    orderLines: [{ orderable: product, orderedQuantity: 1 }],
    products: [product],
    summaries: [
      {
        orderable: product,
        stockOnHand: 10,
        canFulfillForMe: ['new', 'saved', 'stocked'].map((id) => ({
          orderable: product,
          lot: { id },
          stockOnHand: id === 'stocked' ? 10 : 0,
          stockCard: { id },
          active: true,
        })),
      },
    ],
    savedLines: [saved],
  });
  expect(lines.map((line) => line.lot?.id).sort()).toEqual(['saved', 'stocked']);
  expect(
    shipmentGroups([{ orderable: product, orderedQuantity: 1 }], lines)[0]
      .children.flatMap((group) => group.lines)
      .map((line) => line.lot?.id),
  ).toContain('saved');
});
it('drops malformed saved products before product and lot query keys or line projection', () => {
  const malformed = [
    { orderable: null, lot: { id: 'orphan' }, quantityShipped: 2 },
  ] satisfies ShipmentSavedLine[];
  expect(shipmentSavedProductsOptions(malformed).queryKey).toEqual(
    shipmentSavedProductsOptions([]).queryKey,
  );
  expect(shipmentLotsOptions([], malformed).queryKey).toEqual(shipmentLotsOptions([]).queryKey);
  expect(
    buildShipmentLines({ orderLines: [], products: [], summaries: [], savedLines: malformed }),
  ).toEqual([]);
});
