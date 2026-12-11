import { expect, it } from 'vitest';
import {
  hasShipmentFill,
  shipmentConfirmationSchema,
  shipmentMinimumDate,
} from '@/features/orders/lib/selv-shipment';
import { shipmentConfirmBody } from '@/features/orders/lib/shipment-body';
import { validateShipmentFill } from '@/features/orders/lib/shipment-lines';
import { shipmentFillPacks } from '@/features/orders/lib/shipment-quantities';

it('takes the latest submitted non-starter count and falls back without counts', () => {
  expect(
    shipmentMinimumDate([
      { isDraft: false, occurredDate: '2026-03-01' },
      { isDraft: false, occurredDate: '2026-02-01' },
      { isDraft: true, occurredDate: '2026-05-01' },
      { isDraft: false, isStarter: true, occurredDate: '2026-06-01' },
    ]),
  ).toBe('2026-03-01');
  expect(shipmentMinimumDate([])).toBe('1900-02-01');
});
const details = {
  shipmentDate: '2026-03-01',
  volumesCount: '0',
  icePacksCount: '123456789',
  packingPerson: 'Packer',
  truckRegistration: 'AAA123XX',
  trailerRegistration: '',
  securitySeal: '',
};
it('validates the truck pattern, all transport limits and date bounds', () => {
  const schema = shipmentConfirmationSchema('2026-02-01', '2026-03-01');
  expect(schema.safeParse(details).success).toBe(true);
  for (const change of [
    { truckRegistration: 'aaa123xx' },
    { truckRegistration: 'AAA123X' },
    { volumesCount: '1234567890' },
    { icePacksCount: '-1' },
    { packingPerson: 'a'.repeat(256) },
    { trailerRegistration: 'a'.repeat(256) },
    { securitySeal: 'a'.repeat(256) },
    { shipmentDate: '' },
    { shipmentDate: '2026-01-31' },
    { shipmentDate: '2026-03-02' },
  ])
    expect(schema.safeParse({ ...details, ...change }).success).toBe(false);
});
it('posts string extras and the shipment date, leaving empty extras out', () => {
  const body = shipmentConfirmBody({ id: 'draft', order: { id: 'order' } }, [], details);
  expect(body).toMatchObject({
    shipmentDate: details.shipmentDate,
    extraData: {
      volumesCount: '0',
      icePacksCount: '123456789',
      packingPerson: 'Packer',
      truckRegistration: 'AAA123XX',
    },
  });
  expect(body.extraData).not.toHaveProperty('trailerRegistration');
  expect(body.extraData).not.toHaveProperty('securitySeal');
});
it('derives core rounded packs from doses and refuses an all-zero shipment', () => {
  const product = { netContent: 10, packRoundingThreshold: 5, roundToZero: true };
  expect(shipmentFillPacks('15', product, 'DOSES')).toBe(1);
  expect(shipmentFillPacks('16', product, 'DOSES')).toBe(2);
  expect(shipmentFillPacks('4', product, 'DOSES')).toBe(0);
  expect(shipmentFillPacks('4', { ...product, roundToZero: false }, 'DOSES')).toBe(1);
  expect(hasShipmentFill([{ fill: 0 }, { fill: null }])).toBe(false);
  expect(hasShipmentFill([{ fill: 1 }])).toBe(true);
});

it('validates stock against rounded packs and rejects missing pack size in dose mode', () => {
  const line = {
    key: 'p',
    orderedProductId: 'p',
    product: { id: 'p', netContent: 10, packRoundingThreshold: 5 },
    lot: null,
    stockOnHand: 10,
    fill: 0,
  };
  expect(validateShipmentFill(line, '15', 'DOSES')).toBeNull();
  expect(validateShipmentFill(line, '16', 'DOSES')).toBe('orders.shipment.fill-exceeds-stock');
  expect(
    validateShipmentFill({ ...line, product: { ...line.product, netContent: 0 } }, '1', 'DOSES'),
  ).toBe('orders.shipment.invalid-pack-size');
});

it('validates Arabic counts and sends Latin digit extras', () => {
  const value = { ...details, volumesCount: '١٢', icePacksCount: '۰' };
  expect(shipmentConfirmationSchema('2026-02-01', '2026-03-01').safeParse(value).success).toBe(
    true,
  );
  expect(shipmentConfirmBody({ id: 'd', order: { id: 'o' } }, [], value).extraData).toMatchObject({
    volumesCount: '12',
    icePacksCount: '0',
  });
});
