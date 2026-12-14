import { expect, it } from 'vitest';
import type { ReportField } from '@/features/reports/lib/report-parameters';
import { excludedReportFields } from '@/features/reports/lib/selv-report-exclusion';

const fields: ReportField[] = ['facility', 'geographicZone', 'facilityType', 'program'].map(
  (name, index) => ({ name, key: String(index), kind: 'text', label: name, required: false }),
);
it('excludes the opposing wire names only while a value is selected', () => {
  expect(excludedReportFields(fields, '0')).toEqual(['1', '2']);
  expect(excludedReportFields(fields, '1')).toEqual(['0']);
  expect(excludedReportFields(fields, '2')).toEqual(['0']);
  expect(excludedReportFields(fields, '3')).toEqual([]);
  expect(
    excludedReportFields(
      fields.filter((field) => field.name !== 'facility'),
      '1',
    ),
  ).toEqual([]);
});

it('re-enables choices when cleared, and permits excluded required fields without sending them', async () => {
  const { reportFieldExcluded } = await import('./selv-report-exclusion');
  const { reportParametersSchema, serializeReportParams } = await import('./report-parameters');
  expect(reportFieldExcluded(fields, '0', { '1': 'zone' })).toBe(true);
  expect(reportFieldExcluded(fields, '0', { '2': 'type' })).toBe(true);
  expect(reportFieldExcluded(fields, '0', { '1': null, '2': null })).toBe(false);
  expect(reportFieldExcluded(fields, '1', { '0': 'facility' })).toBe(true);
  expect(reportFieldExcluded(fields, '2', { '0': null })).toBe(false);
  const required = fields.map((field) => ({ ...field, required: field.name !== 'program' }));
  const values = { format: 'pdf', '0': 'facility', '1': null, '2': null, '3': '' };
  expect(reportParametersSchema(required).safeParse(values).success).toBe(true);
  expect(serializeReportParams(fields, values, 'pt')).toEqual({ facility: 'facility', lang: 'pt' });
});
