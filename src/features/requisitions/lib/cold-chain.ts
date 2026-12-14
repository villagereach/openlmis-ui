import { calculateLine } from '@/features/requisitions/lib/calculations';
import { buildLines } from '@/features/requisitions/lib/lines';
import type {
  Requisition,
  RequisitionApprovedProduct,
  RequisitionProduct,
} from '@/features/requisitions/lib/requisition';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';

export function orderVolume(
  record: Requisition,
  products: readonly RequisitionProduct[],
  approved: readonly RequisitionApprovedProduct[] = [],
  months = 1,
) {
  return buildLines(record, products, approved).reduce((sum, model) => {
    const product = model.product;
    if (
      model.line.skipped ||
      product?.maximumTemperature == null ||
      product.maximumTemperature.value > 8
    )
      return sum;
    const line = calculateLine(model, record, months);
    return (
      sum +
      ((line.packsToShip ?? 0) *
        (product.netContent ?? 0) *
        (product.inBoxCubeDimension?.value ?? 0)) /
        1000
    );
  }, 0);
}

export const overCapacity = (volume: number, capacity: number | undefined) =>
  capacity === undefined ? 0 : Math.max(0, volume - capacity);

export function coldChainExtraData(
  record: Requisition & Pick<RequisitionRecord, 'extraData'>,
  products: readonly RequisitionProduct[],
  capacity: number | undefined,
  approved: readonly RequisitionApprovedProduct[] = [],
  months = 1,
) {
  return {
    ...record.extraData,
    ...(capacity === undefined ? {} : { availableCceCapacity: capacity }),
    orderVolume: orderVolume(record, products, approved, months),
  };
}
