import { z } from 'zod';
import { dateValue } from '@/lib/date-value';
import { wholeNumberText } from '@/lib/whole-number';

export type ShipmentInventoryHistory = readonly {
  isDraft: boolean;
  isStarter?: boolean;
  occurredDate?: string | null;
}[];
export type ShipmentInventory = {
  queryKey: readonly unknown[];
  queryFn: () => Promise<ShipmentInventoryHistory>;
};
export const SHIPMENT_MINIMUM_DATE = '1900-02-01';
export const shipmentMinimumDate = (history: ShipmentInventoryHistory) =>
  history.reduce(
    (latest, item) =>
      !item.isDraft && !item.isStarter && item.occurredDate && item.occurredDate > latest
        ? item.occurredDate
        : latest,
    SHIPMENT_MINIMUM_DATE,
  );
export const hasShipmentFill = (lines: readonly { fill: number | null }[]) =>
  lines.some((line) => (line.fill ?? 0) > 0);
export const shipmentTransportFields = [
  'volumesCount',
  'icePacksCount',
  'packingPerson',
  'truckRegistration',
  'trailerRegistration',
  'securitySeal',
] as const;
export const emptyShipmentTransport = {
  volumesCount: '',
  icePacksCount: '',
  packingPerson: '',
  truckRegistration: '',
  trailerRegistration: '',
  securitySeal: '',
};
export const shipmentConfirmationSchema = (minimum: string, today: string) => {
  const count = wholeNumberText(
    { invalid: 'selv.shipment.count-invalid', tooLarge: 'selv.shipment.count-invalid' },
    { optional: true, max: 999_999_999 },
  ).refine((value) => value.length <= 9, 'selv.shipment.count-invalid');
  const text = z.string().max(255, 'selv.shipment.text-too-long');
  return z.object({
    shipmentDate: dateValue({ required: 'stock-events.required' }).pipe(
      z.string().refine((date) => date >= minimum && date <= today, 'selv.shipment.date-range'),
    ),
    volumesCount: count,
    icePacksCount: count,
    packingPerson: text,
    truckRegistration: text.refine(
      (value) => value === '' || /^[A-Z]{3}[0-9]{3}[A-Z]{2}$/.test(value),
      'selv.shipment.truck-invalid',
    ),
    trailerRegistration: text,
    securitySeal: text,
  });
};
export type ShipmentConfirmation = z.infer<ReturnType<typeof shipmentConfirmationSchema>>;
