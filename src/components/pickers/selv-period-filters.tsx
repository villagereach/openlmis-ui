import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DataTableComboboxFilter } from '@/components/data-table/data-table-filters';
import {
  processingPeriodsOptions,
  processingSchedulesOptions,
} from '@/features/reference-data/api/queries';
import { withPicked } from '@/lib/filter-options';

export function SelvPeriodFilters({
  scheduleId,
  periodId,
  onScheduleChange,
  onPeriodChange,
}: {
  scheduleId?: string;
  periodId?: string;
  onScheduleChange: (value: string | undefined) => void;
  onPeriodChange: (value: string | undefined) => void;
}) {
  const { t } = useTranslation();
  const schedules = useQuery(processingSchedulesOptions());
  const periods = useQuery({
    ...processingPeriodsOptions({ processingScheduleId: scheduleId ?? '' }),
    enabled: Boolean(scheduleId),
  });
  const unknown = t('valid-assignments.unknown');
  return (
    <>
      <DataTableComboboxFilter
        label={t('selv.filters.processing-schedule')}
        value={scheduleId ?? ''}
        options={
          withPicked(
            schedules.data?.map(({ id, name }) => ({ value: id, label: name })),
            scheduleId,
            unknown,
          ).options
        }
        onValueChange={(value) => onScheduleChange(value || undefined)}
      />
      <fieldset disabled={!scheduleId} className="min-w-0">
        <DataTableComboboxFilter
          label={t('selv.filters.processing-period')}
          value={periodId ?? ''}
          options={
            withPicked(
              periods.data?.map(({ id, name }) => ({ value: id, label: name })),
              periodId,
              unknown,
            ).options
          }
          onValueChange={(value) => onPeriodChange(value || undefined)}
        />
      </fieldset>
    </>
  );
}
