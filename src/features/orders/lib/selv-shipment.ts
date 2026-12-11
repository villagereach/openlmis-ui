import { z } from 'zod';
import { dateValue } from '@/lib/date-value';

export type ShipmentInventoryHistory = readonly {
  isDraft: boolean;
  isStarter?: boolean;
  occurredDate?: string | null;
}[];
export type ShipmentInventory = {
  history?: ShipmentInventoryHistory;
  pending: boolean;
  error: unknown;
  retry: () => void;
};
export const shipmentMinimumDate = (history: ShipmentInventoryHistory) =>
  history.reduce(
    (latest, item) =>
      !item.isDraft && !item.isStarter && item.occurredDate && item.occurredDate > latest
        ? item.occurredDate
        : latest,
    '1900-02-01',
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
  const count = z.string().regex(/^\d{0,9}$/, 'selv.shipment.count-invalid');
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
