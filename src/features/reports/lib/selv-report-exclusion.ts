import type { ReportField, ReportFormValues } from '@/features/reports/lib/report-parameters';

export function excludedReportFields(fields: readonly ReportField[], key: string): string[] {
  const name = fields.find((field) => field.key === key)?.name;
  if (!fields.some((field) => field.name === 'facility')) return [];
  const opposing =
    name === 'facility'
      ? ['geographicZone', 'facilityType']
      : name === 'geographicZone' || name === 'facilityType'
        ? ['facility']
        : [];
  return fields.filter((field) => opposing.includes(field.name)).map((field) => field.key);
}

export const reportFieldExcluded = (
  fields: readonly ReportField[],
  key: string,
  values: ReportFormValues,
) => excludedReportFields(fields, key).some((other) => Boolean(values[other]));
