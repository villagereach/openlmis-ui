import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableToolbar } from '@/components/data-table/data-table';
import {
  DataTableComboboxFilter,
  DataTableSelectFilter,
} from '@/components/data-table/data-table-filters';
import { DataTableFilters } from '@/components/data-table/data-table-filters-popover';
import { SelvPeriodFilters } from '@/components/pickers/selv-period-filters';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { minimalFacilitiesOptions } from '@/features/reference-data/api/queries';
import type { ApprovalSearch } from '@/features/requisitions/lib/approval-search';
import { withPicked } from '@/lib/filter-options';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

export function ApprovalToolbar({
  search,
  programs,
  onFilterChange,
  newestFirst,
  onOrderChange,
  view,
  disabled = false,
}: {
  search: ApprovalSearch;
  programs?: readonly { id: string; name?: string | null }[];
  onFilterChange: (patch: Partial<ApprovalSearch>) => void;
  newestFirst: boolean;
  onOrderChange: (newestFirst: boolean) => void;
  view: ReactNode;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const facilities = useQuery(minimalFacilitiesOptions());
  const orders = [
    { value: 'desc', label: t('requisitions.approve.sort-newest') },
    { value: 'asc', label: t('requisitions.approve.sort-oldest') },
  ];
  return (
    <DataTableToolbar>
      <div className="flex-1 @2xl/main:me-auto @2xl/main:flex-none">
        <DataTableFilters
          size="lg"
          activeCount={
            [
              search.program,
              search.facility,
              search.processingScheduleId,
              search.processingPeriod,
            ].filter(Boolean).length
          }
          disabled={disabled}
          onClear={() =>
            onFilterChange({
              program: undefined,
              facility: undefined,
              processingScheduleId: undefined,
              processingPeriod: undefined,
              page: undefined,
            })
          }
        >
          <DataTableSelectFilter
            label={t('requisitions.filters.program')}
            allLabel={t('requisitions.filters.all-programs')}
            value={search.program ?? ''}
            disabled={!programs?.length}
            options={(programs ?? []).map(({ id, name }) => ({ value: id, label: name ?? id }))}
            onValueChange={(program) =>
              onFilterChange({ program: program || undefined, page: undefined })
            }
          />
          <DataTableComboboxFilter
            label={t('facility-program.facility')}
            value={search.facility ?? ''}
            options={
              withPicked(
                facilities.data?.map(({ id, name, code }) => ({ value: id, label: name ?? code })),
                search.facility,
                t('valid-assignments.unknown'),
              ).options
            }
            onValueChange={(value) =>
              onFilterChange({ facility: value || undefined, page: undefined })
            }
          />
          <SelvPeriodFilters
            scheduleId={search.processingScheduleId}
            periodId={search.processingPeriod}
            onScheduleChange={(value) =>
              onFilterChange({
                processingScheduleId: value,
                processingPeriod: undefined,
                page: undefined,
              })
            }
            onPeriodChange={(value) => onFilterChange({ processingPeriod: value, page: undefined })}
          />
        </DataTableFilters>
      </div>
      <div
        className="flex-1 @2xl/main:flex-none"
        data-tour={disabled ? undefined : TOUR_ANCHORS.approvalSort}
      >
        <Select
          value={newestFirst ? 'desc' : 'asc'}
          items={orders}
          disabled={disabled}
          onValueChange={(order) => {
            if (order) onOrderChange(order === 'desc');
          }}
        >
          <SelectTrigger aria-label={t('data-table.sort-by')} size="lg" width="full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {orders.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <div className="flex-1 @2xl/main:flex-none">{view}</div>
    </DataTableToolbar>
  );
}
