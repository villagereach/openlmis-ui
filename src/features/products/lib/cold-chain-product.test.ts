import { expect, it } from 'vitest';
import {
  EMPTY_PRODUCT_FORM,
  hasProductChanges,
  productFormSchema,
  toProductFormValues,
  toProductUpdateBody,
} from '@/features/products/lib/product-form';
import type { ProductDetail } from '@/features/products/lib/types';

const values = {
  ...EMPTY_PRODUCT_FORM,
  productCode: 'P',
  dispensingUnit: 'dose',
  netContent: '10',
  packRoundingThreshold: '0',
  minimumTemperature: '-2',
  maximumTemperature: '8',
  inBoxCubeDimension: '1,25',
};
const saved: ProductDetail = {
  id: 'p',
  productCode: 'P',
  fullProductName: null,
  description: null,
  dispensable: { dispensingUnit: 'dose' },
  netContent: 10,
  packRoundingThreshold: 0,
  roundToZero: false,
  programs: [],
};
it('validates optional decimal temperatures, their range and positive volume', () => {
  const schema = productFormSchema([]);
  expect(schema.safeParse(values).success).toBe(true);
  for (const inBoxCubeDimension of ['0', '-1', 'Infinity', 'abc'])
    expect(schema.safeParse({ ...values, inBoxCubeDimension }).success).toBe(false);
  expect(schema.safeParse({ ...values, minimumTemperature: '9' }).success).toBe(false);
  expect(
    schema.safeParse({
      ...values,
      minimumTemperature: '',
      maximumTemperature: '',
      inBoxCubeDimension: '',
    }).success,
  ).toBe(true);
});
it('saves units with values, detects edits and removes cleared objects without losing other product data', () => {
  const body = toProductUpdateBody(values, saved);
  expect(body.minimumTemperature).toEqual({ value: -2, temperatureMeasurementUnitCode: 'CEL' });
  expect(body.inBoxCubeDimension).toEqual({ value: 1.25, measurementUnitCode: 'MLT' });
  expect(hasProductChanges(toProductFormValues(body), body)).toBe(false);
  const cleared = {
    ...toProductFormValues(body),
    minimumTemperature: '',
    maximumTemperature: '',
    inBoxCubeDimension: '',
  };
  expect(hasProductChanges(cleared, body)).toBe(true);
  const wire = JSON.parse(
    JSON.stringify(toProductUpdateBody(cleared, { ...body, custom: 'kept' })),
  );
  expect(wire).not.toHaveProperty('minimumTemperature');
  expect(wire).not.toHaveProperty('maximumTemperature');
  expect(wire).not.toHaveProperty('inBoxCubeDimension');
  expect(wire).toHaveProperty('custom', 'kept');
});
