import type { ParseKeys } from 'i18next';
import { z } from 'zod';
import type { CreateProductBody, ProductDetail } from '@/features/products/lib/types';
import { toWholeNumber, wholeNumberText } from '@/lib/whole-number';

const errorKey = (key: ParseKeys) => key;

const toCode = (text: string) => text.replace(/\s/g, '');

const sameCode = (a: string, b: string) => toCode(a).toLowerCase() === toCode(b).toLowerCase();

const packSize = (required: ParseKeys, min?: { value: number; tooSmall: ParseKeys }) =>
  wholeNumberText(
    {
      required,
      invalid: errorKey('products.form.whole-number'),
      tooLarge: errorKey('products.form.too-large'),
    },
    { min, max: Number.MAX_SAFE_INTEGER },
  );

export const needsDispensingUnit = (product: ProductDetail) => !product.dispensable.sizeCode;

export function productFormSchema(refusedCodes: readonly string[], { unitRequired = true } = {}) {
  const decimal = z
    .string()
    .refine(
      (value) =>
        value.trim() === '' ||
        (/^-?\d+(?:[.,]\d+)?$/.test(value.trim()) &&
          Number.isFinite(Number(value.replace(',', '.')))),
      errorKey('products.cold-chain.invalid-number'),
    );
  return z
    .object({
      minimumTemperature: decimal,
      maximumTemperature: decimal,
      inBoxCubeDimension: decimal.refine(
        (value) => value.trim() === '' || Number(value.replace(',', '.')) > 0,
        errorKey('products.cold-chain.volume-positive'),
      ),
      productCode: z
        .string()
        .trim()
        .min(1, errorKey('products.form.code-required'))
        .refine(
          (code) => !refusedCodes.some((refused) => sameCode(refused, code)),
          errorKey('products.form.code-taken'),
        ),
      fullProductName: z.string(),
      description: z.string(),
      dispensingUnit: unitRequired
        ? z.string().trim().min(1, errorKey('products.form.dispensing-unit-required'))
        : z.string(),
      netContent: packSize(errorKey('products.form.net-content-required'), {
        value: 1,
        tooSmall: errorKey('products.form.net-content-too-small'),
      }),
      packRoundingThreshold: packSize(errorKey('products.form.pack-rounding-threshold-required')),
      roundToZero: z.boolean(),
    })
    .refine(
      (value) =>
        value.minimumTemperature.trim() === '' ||
        value.maximumTemperature.trim() === '' ||
        Number(value.minimumTemperature.replace(',', '.')) <=
          Number(value.maximumTemperature.replace(',', '.')),
      { path: ['minimumTemperature'], message: errorKey('products.cold-chain.temperature-order') },
    );
}

export type ProductFormValues = z.infer<ReturnType<typeof productFormSchema>>;

export const EMPTY_PRODUCT_FORM: ProductFormValues = {
  minimumTemperature: '',
  maximumTemperature: '',
  inBoxCubeDimension: '',
  productCode: '',
  fullProductName: '',
  description: '',
  dispensingUnit: '',
  netContent: '',
  packRoundingThreshold: '',
  roundToZero: false,
};

const optionalText = (text: string) => text.trim() || undefined;

export function toCreateProductBody(values: ProductFormValues): CreateProductBody {
  return {
    minimumTemperature: values.minimumTemperature.trim()
      ? {
          value: Number(values.minimumTemperature.replace(',', '.')),
          temperatureMeasurementUnitCode: 'CEL',
        }
      : undefined,
    maximumTemperature: values.maximumTemperature.trim()
      ? {
          value: Number(values.maximumTemperature.replace(',', '.')),
          temperatureMeasurementUnitCode: 'CEL',
        }
      : undefined,
    inBoxCubeDimension: values.inBoxCubeDimension.trim()
      ? { value: Number(values.inBoxCubeDimension.replace(',', '.')), measurementUnitCode: 'MLT' }
      : undefined,
    productCode: toCode(values.productCode),
    fullProductName: optionalText(values.fullProductName),
    description: optionalText(values.description),
    dispensable: { dispensingUnit: values.dispensingUnit.trim() },
    netContent: toWholeNumber(values.netContent),
    packRoundingThreshold: toWholeNumber(values.packRoundingThreshold),
    roundToZero: values.roundToZero,
  };
}

export function toProductFormValues(product: ProductDetail): ProductFormValues {
  return {
    minimumTemperature:
      product.minimumTemperature == null ? '' : String(product.minimumTemperature.value),
    maximumTemperature:
      product.maximumTemperature == null ? '' : String(product.maximumTemperature.value),
    inBoxCubeDimension:
      product.inBoxCubeDimension == null ? '' : String(product.inBoxCubeDimension.value),
    productCode: product.productCode,
    fullProductName: product.fullProductName ?? '',
    description: product.description ?? '',
    dispensingUnit: product.dispensable.dispensingUnit ?? '',
    netContent: String(product.netContent),
    packRoundingThreshold: String(product.packRoundingThreshold),
    roundToZero: product.roundToZero,
  };
}

export function toProductUpdateBody(
  values: ProductFormValues,
  saved: ProductDetail,
): ProductDetail {
  const body = toCreateProductBody(values);
  return {
    ...saved,
    ...body,
    fullProductName: body.fullProductName ?? null,
    description: body.description ?? null,
    dispensable: body.dispensable.dispensingUnit
      ? { ...saved.dispensable, ...body.dispensable }
      : saved.dispensable,
  };
}

const sameNumber = (text: string, saved: number) =>
  text.trim() !== '' && toWholeNumber(text) === saved;

const savedText = (value: string | null | undefined) => value?.trim() || null;

export function hasProductChanges(values: ProductFormValues, saved: ProductDetail) {
  const body = toProductUpdateBody(values, saved);
  return (
    (['minimumTemperature', 'maximumTemperature', 'inBoxCubeDimension'] as const).some(
      (key) => body[key]?.value !== saved[key]?.value,
    ) ||
    body.productCode !== saved.productCode ||
    body.fullProductName !== savedText(saved.fullProductName) ||
    body.description !== savedText(saved.description) ||
    (values.dispensingUnit.trim() || null) !== savedText(saved.dispensable.dispensingUnit) ||
    !sameNumber(values.netContent, saved.netContent) ||
    !sameNumber(values.packRoundingThreshold, saved.packRoundingThreshold) ||
    body.roundToZero !== saved.roundToZero
  );
}

export const PRODUCT_FIELD_ERRORS = {
  'referenceData.error.orderable.productCode.mustBeUnique': {
    field: 'productCode',
    key: 'products.form.code-taken',
  },
} as const;
