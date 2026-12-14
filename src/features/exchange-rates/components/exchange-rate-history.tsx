import { useSuspenseQuery } from '@tanstack/react-query';
import { createColumnHelper, useTable } from '@tanstack/react-table';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DataTable,
  DataTableEmpty,
  type DataTableFeatures,
  DataTableHeaderLabel,
  DataTableSkeleton,
  dataTableFeatures,
} from '@/components/data-table/data-table';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { CellText, TableCards, TableCardsSkeleton } from '@/components/display/table-cards';
import { formatTimestamp } from '@/components/form/date-value';
import type { ExchangeRate } from '@/features/exchange-rates/api/api';
import { exchangeRatesOptions } from '@/features/exchange-rates/api/queries';
import type { RateSearch } from '@/features/exchange-rates/lib/search';
import { useDeploymentTimeZone } from '@/hooks/use-deployment-time-zone';
import { usePagedTableSearch } from '@/hooks/use-page-start';
import type { SearchChange } from '@/lib/table-search';
import { toPaginationState } from '@/lib/table-search';

const helper = createColumnHelper<DataTableFeatures, ExchangeRate>();
const EMPTY: ExchangeRate[] = [];
const noop = () => {};
const getRowId = (_rate: ExchangeRate, index: number) => String(index);
const DEFAULT_SORT = { id: 'validFrom', desc: true };
function useHistoryTable(
  data: ExchangeRate[],
  search: RateSearch,
  cards: boolean,
  onSearchChange: SearchChange<RateSearch>,
  timeZone?: string,
) {
  const { t, i18n } = useTranslation();
  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor('rate', {
          meta: { label: t('exchange-rates.rate') },
          header: () => <DataTableHeaderLabel>{t('exchange-rates.rate')}</DataTableHeaderLabel>,
          cell: ({ getValue }) => (
            <CellText>
              {new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(
                getValue(),
              )}
            </CellText>
          ),
        }),
        helper.accessor('validFrom', {
          meta: { label: t('exchange-rates.valid-from') },
          header: () => (
            <DataTableHeaderLabel>{t('exchange-rates.valid-from')}</DataTableHeaderLabel>
          ),
          cell: ({ getValue }) => (
            <CellText>
              {formatTimestamp(getValue(), i18n.language, { time: 'short', timeZone })}
            </CellText>
          ),
        }),
        helper.accessor('createdByName', {
          meta: { label: t('exchange-rates.entered-by') },
          header: () => (
            <DataTableHeaderLabel>{t('exchange-rates.entered-by')}</DataTableHeaderLabel>
          ),
          cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
        }),
      ]),
    [t, i18n.language, timeZone],
  );
  const { pageStart, searchState } = usePagedTableSearch({
    search,
    cards,
    defaultSort: DEFAULT_SORT,
    onSearchChange,
  });
  const { pageIndex, pageSize } = toPaginationState(search);
  const page = data.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data: page,
    rowCount: data.length,
    getRowId,
    manualPagination: true,
    manualSorting: true,
    enableSorting: false,
    ...searchState,
  });
  return { table, pageStart };
}
export function ExchangeRateHistorySkeleton({
  cards,
  search,
}: {
  cards: boolean;
  search: RateSearch;
}) {
  const { table } = useHistoryTable(EMPTY, search, false, noop);
  const rowCount = toPaginationState(search).pageSize;
  return cards ? (
    <TableCardsSkeleton table={table} title="rate" rowCount={rowCount} />
  ) : (
    <DataTableSkeleton table={table} rowCount={rowCount} />
  );
}
export function ExchangeRateHistory({
  cards,
  search,
  onSearchChange,
}: {
  cards: boolean;
  search: RateSearch;
  onSearchChange: SearchChange<RateSearch>;
}) {
  const { t } = useTranslation();
  const { data } = useSuspenseQuery(exchangeRatesOptions());
  const { table, pageStart } = useHistoryTable(
    data,
    search,
    cards,
    onSearchChange,
    useDeploymentTimeZone(),
  );
  const { pageIndex, pageSize } = toPaginationState(search);
  const last = Math.max(1, Math.ceil(data.length / pageSize));
  useEffect(() => {
    if (pageIndex >= last) onSearchChange({ page: last > 1 ? last : undefined }, true);
  }, [pageIndex, last, onSearchChange]);
  const empty = (
    <DataTableEmpty
      title={t('exchange-rates.empty')}
      description={t('exchange-rates.empty-description')}
    />
  );
  const footer = data.length > 0 && <DataTablePagination table={table} />;
  return cards ? (
    <TableCards table={table} title="rate" footer={footer} empty={empty} listRef={pageStart.ref} />
  ) : (
    <DataTable table={table} footer={footer} empty={empty} />
  );
}
