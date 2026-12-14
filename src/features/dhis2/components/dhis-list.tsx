import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ColumnVisibilityState, createColumnHelper, useTable } from '@tanstack/react-table';
import type { ParseKeys, TFunction } from 'i18next';
import {
  CalendarIcon,
  DatabaseIcon,
  ListTreeIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/components/app-shell/list-error';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import {
  DataTable,
  DataTableColumnHeader,
  DataTableEmpty,
  type DataTableFeatures,
  DataTableHeaderLabel,
  DataTableSkeleton,
  DataTableToolbar,
  dataTableFeatures,
} from '@/components/data-table/data-table';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { DataTableSearch } from '@/components/data-table/data-table-search';
import { DataTableViewOptions } from '@/components/data-table/data-table-view-options';
import { type CardAction, RowActions } from '@/components/display/card-actions';
import { CellText, TableCards, TableCardsSkeleton } from '@/components/display/table-cards';
import { SelvDeleteDialog } from '@/components/shared/selv-delete-dialog';
import { Button } from '@/components/ui/button';
import {
  Workspace,
  WorkspaceContent,
  WorkspaceDescription,
  WorkspaceHeader,
  WorkspaceHeading,
  WorkspaceIcon,
  WorkspaceTitle,
} from '@/components/workspace/workspace';
import { deleteDataset, deleteElement, deleteServer } from '@/features/dhis2/api/api';
import { dhisListOptions } from '@/features/dhis2/api/queries';
import { DhisDialog } from '@/features/dhis2/components/dhis-dialog';
import { INDICATOR_KEYS, INDICATORS } from '@/features/dhis2/lib/policy';
import {
  CLOSED_DHIS_DIALOGS,
  DEFAULT_DHIS_SORT,
  type DhisSearch,
} from '@/features/dhis2/lib/search';
import type { DhisLevel, DhisRow } from '@/features/dhis2/lib/types';
import { useCardView } from '@/hooks/use-card-view';
import { usePagedTableSearch } from '@/hooks/use-page-start';
import { useSearchNavigation } from '@/hooks/use-search-navigation';
import { queryKeys } from '@/lib/key-factory';
import { type Permissions, parsePermissions } from '@/lib/permissions';
import { RIGHTS } from '@/lib/rights';
import { type SearchChange, searchSort, toPaginationState } from '@/lib/table-search';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

const FIELDS = {
  servers: ['name', 'url', 'username'],
  datasets: ['name', 'dhisDatasetId', 'cronExpression'],
  elements: ['name', 'source', 'indicator', 'orderable', 'element'],
} as const;
const LABELS: Record<string, ParseKeys> = {
  name: 'dhis2.name',
  url: 'dhis2.url',
  username: 'dhis2.username',
  dhisDatasetId: 'dhis2.dataset-id',
  cronExpression: 'dhis2.schedule',
  source: 'dhis2.source',
  indicator: 'dhis2.indicator',
  orderable: 'dhis2.product',
  element: 'dhis2.data-element',
};
const helper = createColumnHelper<DataTableFeatures, DhisRow>();
const EMPTY: DhisRow[] = [];
const getRowId = (row: DhisRow) => row.id;
type ListProps = {
  level: DhisLevel;
  serverId?: string;
  datasetId?: string;
  search: DhisSearch;
  permissions: Permissions;
  label?: string;
  pending?: boolean;
};

export function DhisListPage({
  level,
  serverId = '',
  datasetId = '',
  search,
  permissions,
  label,
  pending = false,
}: ListProps) {
  const { t } = useTranslation();
  const { updateSearch, openDialog, closeDialog } =
    useSearchNavigation<DhisSearch>(CLOSED_DHIS_DIALOGS);
  const columns = FIELDS[level].filter((id) => id !== 'name').map((id) => ({ id }));
  const view = useCardView(columns, `dhis2-${level}-columns`);
  const focus = useRef<HTMLDivElement>(null);
  const cache = useQueryClient();
  const deleteName = cache
    .getQueryData(dhisListOptions(level, serverId, datasetId).queryKey)
    ?.find((row) => row.id === search.remove)?.name;

  const remove = (id: string) =>
    level === 'servers'
      ? deleteServer(id)
      : level === 'datasets'
        ? deleteDataset(serverId, id)
        : deleteElement(serverId, datasetId, id);
  const onSearchChange: SearchChange<DhisSearch> = (patch, replace, options) =>
    updateSearch(
      (previous) => ({
        ...CLOSED_DHIS_DIALOGS,
        ...(typeof patch === 'function' ? patch(previous) : patch),
      }),
      replace,
      options,
    );
  const tableProps = {
    level,
    serverId,
    datasetId,
    search,
    permissions,
    onSearchChange,
    clampPage: (page: number | undefined) => updateSearch({ page }, true),
    columnVisibility: view.columnView.visibility,
    cards: view.cards,
    openDialog,
  };
  return (
    <Workspace>
      <WorkspaceHeader>
        <WorkspaceHeading>
          <WorkspaceIcon>
            <DatabaseIcon />
          </WorkspaceIcon>
          <WorkspaceTitle>{t(`dhis2.${level}`)}</WorkspaceTitle>
          <WorkspaceDescription>
            {pending
              ? t('dhis2.form-description')
              : t(`dhis2.${level}-description`, { name: label ?? '' })}
          </WorkspaceDescription>
        </WorkspaceHeading>
      </WorkspaceHeader>
      <WorkspaceContent>
        <div className="flex flex-col gap-4" ref={view.measure}>
          {level !== 'servers' && (
            <div>
              <Button
                nativeButton={false}
                variant="outline"
                size="lg"
                disabled={pending}
                render={
                  level === 'datasets' ? (
                    <Link to="/administration/dhis2" />
                  ) : (
                    <Link to="/administration/dhis2/$serverId" params={{ serverId }} />
                  )
                }
              >
                <ListTreeIcon data-icon="inline-start" />
                {t(level === 'datasets' ? 'dhis2.servers' : 'dhis2.datasets')}
              </Button>
            </div>
          )}
          <DataTableToolbar>
            <div className="flex-1 @2xl/main:max-w-sm">
              <DataTableSearch
                size="lg"
                value={search.name ?? ''}
                disabled={pending}
                placeholder={t('dhis2.search')}
                onValueChange={(name) =>
                  onSearchChange({ name: name || undefined, page: undefined }, true)
                }
              />
            </div>
            <div className="@2xl/main:ms-auto">
              <DataTableViewOptions
                size="lg"
                disabled={pending}
                layout={view.layout}
                columns={columns.map(({ id }) => ({ id, label: t(LABELS[id] ?? 'dhis2.name') }))}
                visibility={view.columnView.visibility}
                onVisibilityChange={view.columnView.onVisibilityChange}
                onReset={view.columnView.onReset}
                sort={{
                  columns: FIELDS[level].map((id) => ({
                    id,
                    label: t(LABELS[id] ?? 'dhis2.name'),
                  })),
                  ...searchSort<DhisSearch>(search, DEFAULT_DHIS_SORT, (patch) =>
                    onSearchChange(patch),
                  ),
                }}
              />
            </div>
            <Button
              size="lg"
              data-tour={TOUR_ANCHORS.listCreate}
              disabled={pending}
              onClick={() => openDialog({ dialog: 'new' })}
            >
              <PlusIcon data-icon="inline-start" />
              {t(`dhis2.add-${level}`)}
            </Button>
          </DataTableToolbar>
          <div ref={focus} tabIndex={-1}>
            <QueryBoundary
              resetKey={`${level}-${serverId}-${datasetId}`}
              pendingFallback={<DhisTable {...tableProps} rows={EMPTY} loading />}
              errorComponent={({ error, reset }) => (
                <ListError
                  error={error}
                  reset={reset}
                  title={t('error.title')}
                  description={t('dhis2.load-error')}
                />
              )}
            >
              {pending ? (
                <DhisTable {...tableProps} rows={EMPTY} loading />
              ) : (
                <LoadedTable {...tableProps} />
              )}
            </QueryBoundary>
          </div>
        </div>
      </WorkspaceContent>
      <DhisDialog
        level={level}
        serverId={serverId}
        datasetId={datasetId}
        target={search.dialog}
        permissions={permissions}
        onClose={closeDialog}
      />
      <SelvDeleteDialog
        target={search.remove}
        title={
          deleteName
            ? t('dhis2.delete-title', { name: deleteName })
            : t('dhis2.delete-title-unnamed')
        }
        description={t('dhis2.delete-description')}
        remove={remove}
        queryKey={queryKeys.dhis2.all}
        onClose={closeDialog}
        focusAfterDelete={() => focus.current}
      />
    </Workspace>
  );
}

type TableProps = {
  level: DhisLevel;
  serverId: string;
  datasetId: string;
  search: DhisSearch;
  permissions: Permissions;
  onSearchChange: SearchChange<DhisSearch>;
  clampPage: (page: number | undefined) => void;
  columnVisibility: ColumnVisibilityState;
  cards: boolean;
  openDialog: (patch: Partial<DhisSearch>) => void;
};
function LoadedTable(props: TableProps) {
  const search = useDeferredValue(props.search);
  const { data } = useSuspenseQuery(dhisListOptions(props.level, props.serverId, props.datasetId));
  return <DhisTable {...props} search={search} rows={data} stale={search !== props.search} />;
}
function DhisTable({
  rows,
  loading = false,
  stale = false,
  ...props
}: TableProps & { rows: DhisRow[]; loading?: boolean; stale?: boolean }) {
  const { t, i18n } = useTranslation();
  const {
    level,
    serverId,
    search,
    permissions,
    onSearchChange,
    clampPage,
    columnVisibility,
    cards,
    openDialog,
  } = props;
  const columns = useMemo(
    () =>
      helper.columns([
        ...FIELDS[level].map((id) =>
          helper.accessor(id, {
            header: ({ column }) => (
              <DataTableColumnHeader column={column} title={t(LABELS[id] ?? 'dhis2.name')} />
            ),
            cell: ({ row }) => (
              <CellText strong={id === 'name'}>{displayValue(row.original, id, t)}</CellText>
            ),
            enableHiding: id !== 'name',
            meta: { label: t(LABELS[id] ?? 'dhis2.name') },
          }),
        ),
        helper.display({
          id: 'actions',
          header: () => <DataTableHeaderLabel>{t('data-table.actions')}</DataTableHeaderLabel>,
          enableHiding: false,
          meta: { className: 'w-24', skeleton: 'control' },
          cell: ({ row }) => (
            <DhisActions
              row={row.original}
              level={level}
              serverId={serverId}
              permissions={permissions}
              disabled={stale}
              openDialog={openDialog}
            />
          ),
        }),
      ]),
    [t, level, serverId, permissions, openDialog, stale],
  );
  const collator = useMemo(
    () => new Intl.Collator(i18n.language, { numeric: true, sensitivity: 'base' }),
    [i18n.language],
  );
  const filtered = rows.filter((row) =>
    row.name
      .toLocaleLowerCase(i18n.language)
      .includes((search.name ?? '').trim().toLocaleLowerCase(i18n.language)),
  );
  const field = FIELDS[level].find((id) => id === search.sort) ?? 'name';
  filtered.sort(
    (a, b) =>
      collator.compare(String(a[field] ?? ''), String(b[field] ?? '')) *
      (search.dir === 'desc' ? -1 : 1),
  );
  const { pageIndex, pageSize } = toPaginationState(search);
  const last = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => {
    if (!loading && pageIndex >= last) clampPage(last > 1 ? last : undefined);
  }, [loading, pageIndex, last, clampPage]);
  const { pageStart, searchState } = usePagedTableSearch({
    search,
    cards,
    defaultSort: DEFAULT_DHIS_SORT,
    onSearchChange,
  });
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data: filtered.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
    rowCount: filtered.length,
    getRowId,
    manualPagination: true,
    manualSorting: true,
    ...searchState,
    state: { ...searchState.state, columnVisibility },
  });
  if (loading)
    return cards ? (
      <TableCardsSkeleton
        table={table}
        title="name"
        rowCount={pageSize}
        actions={
          level === 'servers'
            ? 3
            : level === 'datasets'
              ? permissions.rights.has(RIGHTS.manageDhis2Periods)
                ? 4
                : 3
              : 1
        }
      />
    ) : (
      <DataTableSkeleton table={table} rowCount={pageSize} />
    );
  const empty = (
    <DataTableEmpty
      title={t(search.name ? 'dhis2.no-matches' : 'dhis2.empty')}
      description={t(search.name ? 'dhis2.no-matches-description' : 'dhis2.empty-description')}
      action={
        search.name ? (
          <Button
            variant="destructive"
            onClick={() => onSearchChange({ name: undefined, page: undefined }, true)}
          >
            {t('data-table.clear-filters')}
          </Button>
        ) : undefined
      }
    />
  );
  const footer = filtered.length > 0 && <DataTablePagination table={table} />;
  return cards ? (
    <TableCards
      table={table}
      title="name"
      busy={stale}
      empty={empty}
      footer={footer}
      listRef={pageStart.ref}
    />
  ) : (
    <DataTable table={table} isStale={stale} empty={empty} footer={footer} />
  );
}
function DhisActions({
  row,
  level,
  serverId,
  permissions,
  openDialog,
  disabled,
}: Pick<TableProps, 'level' | 'serverId' | 'permissions' | 'openDialog'> & {
  row: DhisRow;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const actions: CardAction[] = [];
  if (level === 'servers')
    actions.push(
      {
        id: 'edit',
        icon: <PencilIcon />,
        label: t('dhis2.edit-server'),
        onSelect: () => openDialog({ dialog: row.id }),
      },
      {
        id: 'datasets',
        icon: <DatabaseIcon />,
        label: t('dhis2.datasets'),
        link: <Link to="/administration/dhis2/$serverId" params={{ serverId: row.id }} />,
      },
    );
  if (level === 'datasets') {
    actions.push({
      id: 'elements',
      icon: <ListTreeIcon />,
      label: t('dhis2.map-elements'),
      link: (
        <Link
          to="/administration/dhis2/$serverId/$datasetId"
          params={{ serverId, datasetId: row.id }}
        />
      ),
    });
    if (permissions.rights.has(RIGHTS.manageDhis2Periods))
      actions.push({
        id: 'periods',
        icon: <CalendarIcon />,
        label: t('dhis2.map-periods'),
        onSelect: () => openDialog({ dialog: `period:${row.id}` }),
      });
    actions.push({
      id: 'sync',
      icon: <RefreshCwIcon />,
      label: t('dhis2.sync'),
      onSelect: () => openDialog({ dialog: `sync:${row.id}` }),
    });
  }
  actions.push({
    id: 'delete',
    icon: <Trash2Icon />,
    label: t('selv-admin.delete'),
    destructive: true,
    onSelect: () => openDialog({ remove: row.id }),
  });
  return (
    <RowActions
      variant={level === 'elements' ? 'icons' : 'menu'}
      disabled={disabled}
      label={t('dhis2.actions-for', { name: row.name })}
      actions={actions}
    />
  );
}

export function DhisListPending({ level }: { level: DhisLevel }) {
  return <DhisListPage level={level} search={{}} permissions={parsePermissions([])} pending />;
}

function displayValue(row: DhisRow, id: (typeof FIELDS)[DhisLevel][number], t: TFunction) {
  const value = row[id];
  if (id === 'element') return [row.element, row.categoryCombo].filter(Boolean).join(' - ');
  if (id === 'source' && value === 'Requisition') return t('dhis2.requisition');
  if (id === 'indicator') {
    const index = INDICATORS.indexOf(value ?? '');
    const key = INDICATOR_KEYS[index];
    if (key) return t(key);
  }
  if (id === 'cronExpression') {
    if (value === 'MONTHLY') return t('dhis2.monthly');
    if (value === 'WEEKLY') return t('dhis2.weekly');
    if (value === 'DAILY') return t('dhis2.daily');
  }
  return value;
}
