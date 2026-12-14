import { useAppForm } from '@/components/form/form';
import type { ShipmentLine } from '@/features/orders/lib/shipment-lines';
import { type ShipmentUnit, shipmentFillText } from '@/features/orders/lib/shipment-quantities';

export const shipmentFieldKey = (key: string) => encodeURIComponent(key).replaceAll('.', '%2E');
export function shipmentValues(
  lines: readonly ShipmentLine[],
  notes?: string | null,
  unit: ShipmentUnit = 'PACKS',
) {
  return {
    lines: Object.fromEntries(
      lines.map((line) => [
        shipmentFieldKey(line.key),
        { fill: shipmentFillText(line.fill, line.product.netContent, unit) },
      ]),
    ),
    notes: notes ?? '',
  };
}
export function useShipmentForm(initial: ReturnType<typeof shipmentValues>) {
  return useAppForm({ defaultValues: initial });
}
export type ShipmentForm = ReturnType<typeof useShipmentForm>;
