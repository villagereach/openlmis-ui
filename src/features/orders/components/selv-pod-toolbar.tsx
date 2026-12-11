import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableToolbar } from '@/components/data-table/data-table';
import { DataTableSelectFilter } from '@/components/data-table/data-table-filters';
import { DataTableFilters } from '@/components/data-table/data-table-filters-popover';
import { DateFilter } from '@/components/pickers/date-filter';
import { SelvPeriodFilters } from '@/components/pickers/selv-period-filters';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { PodListSearch } from '@/features/orders/lib/pod-search';
import { ORDER_STATUS, POD_STATUSES } from '@/lib/order-status';

const CLEARED = {
  status: undefined,
  periodStart: undefined,
  periodEnd: undefined,
  processingScheduleId: undefined,
  processingPeriodId: undefined,
  page: undefined,
};
export function SelvPodToolbar({
  search,
  onFilterChange,
  view,
}: {
  search: PodListSearch;
  onFilterChange: (patch: Partial<PodListSearch>) => void;
  view: ReactNode;
}) {
  const { t } = useTranslation();
  const change = (patch: Partial<PodListSearch>) => onFilterChange({ ...patch, page: undefined });
  const sorts = [
    { value: 'createdDate,desc', label: t('selv.pod.newest') },
    { value: 'createdDate,asc', label: t('selv.pod.oldest') },
    { value: 'status,asc', label: t('selv.pod.status-asc') },
    { value: 'status,desc', label: t('selv.pod.status-desc') },
  ];
  return (
    <DataTableToolbar>
      <div className="flex-1 @2xl/main:flex-none">
        <DataTableFilters
          size="lg"
          activeCount={
            [
              search.status,
              search.periodStart,
              search.periodEnd,
              search.processingScheduleId,
              search.processingPeriodId,
            ].filter(Boolean).length
          }
          onClear={() => change(CLEARED)}
        >
          <DataTableSelectFilter
            label={t('orders.view.filters.status')}
            value={search.status ?? ''}
            options={POD_STATUSES.map((status) => ({
              value: status,
              label: t(ORDER_STATUS[status]),
            }))}
            onValueChange={(value) =>
              change({ status: value ? (value as PodListSearch['status']) : undefined })
            }
          />
          <DateFilter
            id="pod-period-start"
            label={t('selv.pod.period-start')}
            clearLabel={t('data-table.clear-filter', { label: t('selv.pod.period-start') })}
            value={search.periodStart ?? ''}
            latest={search.periodEnd}
            onValueChange={(value) => change({ periodStart: value || undefined })}
          />
          <DateFilter
            id="pod-period-end"
            label={t('selv.pod.period-end')}
            clearLabel={t('data-table.clear-filter', { label: t('selv.pod.period-end') })}
            value={search.periodEnd ?? ''}
            earliest={search.periodStart}
            onValueChange={(value) => change({ periodEnd: value || undefined })}
          />
          <SelvPeriodFilters
            scheduleId={search.processingScheduleId}
            periodId={search.processingPeriodId}
            onScheduleChange={(value) =>
              change({ processingScheduleId: value, processingPeriodId: undefined })
            }
            onPeriodChange={(value) => change({ processingPeriodId: value })}
          />
        </DataTableFilters>
      </div>
      <div className="flex-1 @2xl/main:flex-none">
        <Select
          items={sorts}
          value={`${search.sort === 'status' ? 'status' : 'createdDate'},${search.dir ?? 'desc'}`}
          onValueChange={(value) => {
            if (!value) return;
            const [sort, dir] = value.split(',');
            change({ sort: sort as PodListSearch['sort'], dir: dir as PodListSearch['dir'] });
          }}
        >
          <SelectTrigger aria-label={t('data-table.sort-by')} size="lg" width="full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {sorts.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <div className="flex-1 @2xl/main:ms-auto @2xl/main:flex-none">{view}</div>
    </DataTableToolbar>
  );
}
