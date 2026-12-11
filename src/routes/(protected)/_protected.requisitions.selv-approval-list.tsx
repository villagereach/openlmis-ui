import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { ClipboardCheckIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorFallback } from '@/components/app-shell/error-fallback';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import {
  DataTableSelectionBar,
  SelectionBarLabel,
} from '@/components/data-table/data-table-selection';
import { DataTableViewOptions } from '@/components/data-table/data-table-view-options';
import { InvalidSubmitDialog } from '@/components/display/invalid-submit-dialog';
import { Button } from '@/components/ui/button';
import {
  Workspace,
  WorkspaceActions,
  WorkspaceContent,
  WorkspaceDescription,
  WorkspaceHeader,
  WorkspaceHeading,
  WorkspaceIcon,
  WorkspaceTitle,
} from '@/components/workspace/workspace';
import { requireRouteRights } from '@/features/auth/lib/access';
import { fetchSelvDistrict, fetchSelvSummary } from '@/features/requisitions/api/selv-batch-api';
import {
  APPROVAL_HIDEABLE_COLUMNS,
  ApprovalTableSkeleton,
  SelvApprovalResults,
} from '@/features/requisitions/components/approval-table';
import {
  type ApprovalSelection,
  approvalProgramsMixed,
  approvalSelectedIds,
} from '@/features/requisitions/lib/approval-search';
import { returnState } from '@/features/requisitions/lib/requisition-return';
import {
  type SelvDistrictSearch,
  selvDistrictSearchSchema,
} from '@/features/requisitions/lib/selv-batch-summary';
import { useCardView } from '@/hooks/use-card-view';
import { useSearchNavigation } from '@/hooks/use-search-navigation';
import { queryKeys } from '@/lib/key-factory';
import { RIGHTS } from '@/lib/rights';
import { getSessionScope } from '@/lib/session-scope';
import { searchSort, toPaginationState } from '@/lib/table-search';
import { selvBatchAccess } from '@/routes/-selv-batch-access';

const districtOptions = (search: SelvDistrictSearch, nodes: readonly string[]) =>
  queryOptions({
    queryKey: [
      ...queryKeys.requisitions.all,
      'approval',
      'selv',
      search.program,
      search.processingPeriod,
      search.district,
      nodes,
    ],
    queryFn: async () => {
      if (!search.program || !search.processingPeriod || !search.district)
        return { content: [], totalElements: 0, totalPages: 0 };
      const summary = await fetchSelvSummary(search.program, search.processingPeriod);
      const content = await fetchSelvDistrict(summary, search.district, nodes);
      return { content, totalElements: content.length, totalPages: 1 };
    },
  });
export const Route = createFileRoute('/(protected)/_protected/requisitions/selv-approval-list')({
  staticData: { rights: [RIGHTS.requisitionApprove], crumbKey: 'selv.batch.district' },
  validateSearch: selvDistrictSearchSchema,
  loaderDeps: ({ search }) => ({
    program: search.program,
    processingPeriod: search.processingPeriod,
    district: search.district,
  }),
  loader: async ({ route, context: { queryClient }, deps }) => {
    await requireRouteRights(queryClient, route);
    const access = await selvBatchAccess(queryClient, deps.program);
    queryClient.prefetchQuery(districtOptions(deps, access.nodes));
    return access;
  },
  component: DistrictPage,
});
function DistrictPage() {
  const { t } = useTranslation();
  const search = Route.useSearch();
  const { nodes } = Route.useLoaderData();
  const view = useCardView(
    APPROVAL_HIDEABLE_COLUMNS,
    'requisitions.selv-approval.column-visibility',
  );
  const { updateSearch } = useSearchNavigation<SelvDistrictSearch>({});
  const sort = searchSort(search, { id: 'authorizedDate', desc: true }, updateSearch);
  return (
    <Workspace>
      <WorkspaceHeader>
        <WorkspaceHeading>
          <WorkspaceIcon>
            <ClipboardCheckIcon />
          </WorkspaceIcon>
          <WorkspaceTitle>{search.district || t('selv.batch.district')}</WorkspaceTitle>
          <WorkspaceDescription>{t('selv.batch.district-description')}</WorkspaceDescription>
        </WorkspaceHeading>
        <WorkspaceActions>
          <Button
            size="lg"
            variant="outline"
            nativeButton={false}
            render={
              <Link
                to="/requisitions/batch-approval-list"
                search={{ program: search.program, processingPeriod: search.processingPeriod }}
              />
            }
          >
            {t('selv.batch.title')}
          </Button>
        </WorkspaceActions>
      </WorkspaceHeader>
      <WorkspaceContent>
        <div ref={view.measure} className="flex flex-col gap-4">
          <DataTableViewOptions
            size="lg"
            layout={view.layout}
            columns={APPROVAL_HIDEABLE_COLUMNS.map(({ id, labelKey }) => ({
              id,
              label: t(labelKey),
            }))}
            sort={{
              ...sort,
              columns: [{ id: 'authorizedDate', label: t('requisitions.approve.date-authorized') }],
            }}
            onReset={view.columnView.onReset}
            onVisibilityChange={view.columnView.onVisibilityChange}
            visibility={view.columnView.visibility}
          />
          <QueryBoundary
            resetKey={JSON.stringify([search.program, search.processingPeriod, search.district])}
            errorComponent={ErrorFallback}
            pendingFallback={
              <ApprovalTableSkeleton
                cards={view.cards}
                columns={view.columnView.visibility}
                search={search}
                batch
              />
            }
          >
            <DistrictResults
              key={JSON.stringify([search.program, search.processingPeriod, search.district])}
              search={search}
              nodes={nodes}
              cards={view.cards}
              columns={view.columnView.visibility}
              onSearchChange={updateSearch}
            />
          </QueryBoundary>
        </div>
      </WorkspaceContent>
    </Workspace>
  );
}
function DistrictResults({
  search,
  nodes,
  ...props
}: Omit<Parameters<typeof SelvApprovalResults>[0], 'data' | 'rowCount'> & {
  search: SelvDistrictSearch;
  nodes: readonly string[];
}) {
  const { t } = useTranslation();
  const { data: result } = useSuspenseQuery(districtOptions(search, nodes));
  const [picked, setPicked] = useState<ApprovalSelection>(new Map());
  const [mixed, setMixed] = useState(false);
  const navigate = useNavigate();
  const sorted = useMemo(
    () =>
      result.content.toSorted((a, b) => {
        const first = a.statusChanges?.AUTHORIZED?.changeDate ?? '';
        const second = b.statusChanges?.AUTHORIZED?.changeDate ?? '';
        return (
          (search.dir === 'asc' ? 1 : -1) * first.localeCompare(second) || a.id.localeCompare(b.id)
        );
      }),
    [result.content, search.dir],
  );
  const { pageIndex, pageSize } = toPaginationState(search);
  const maxPage = Math.max(1, Math.ceil(sorted.length / pageSize));
  useEffect(() => {
    if (pageIndex >= maxPage)
      props.onSearchChange({ page: maxPage > 1 ? maxPage : undefined }, true);
  }, [pageIndex, maxPage, props.onSearchChange]);
  const returnTo = { to: '/requisitions/selv-approval-list' as const, search };
  const openSelected = () => {
    if (approvalProgramsMixed([...picked.values()])) {
      setMixed(true);
      return;
    }
    void navigate({
      to: '/requisitions/approve/batch',
      search: {
        ids: approvalSelectedIds(picked).join(','),
        program: [...picked.values()][0]?.programId,
      },
      state: {
        ...returnState(returnTo),
        requisitionBatchSession: getSessionScope(),
        requisitionBatchRecords: [...picked.values()].flatMap((value) =>
          value.record ? [value.record] : [],
        ),
        requisitionBatchLabels: Object.fromEntries(
          [...picked].map(([id, value]) => [id, value.label]),
        ),
      },
    });
  };
  return (
    <>
      <SelvApprovalResults
        {...props}
        search={search}
        data={sorted.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize)}
        rowCount={sorted.length}
        batch
        picked={picked}
        onSelection={(next) => setPicked(next)}
        returnTo={returnTo}
      />
      <DataTableSelectionBar
        placement="footer"
        count={picked.size}
        onClear={() => setPicked(new Map())}
      >
        <Button size="lg" onClick={openSelected}>
          <SelectionBarLabel
            full={t('requisitions.approve.view-selected')}
            short={t('requisitions.approve.view-selected-short')}
          />
        </Button>
      </DataTableSelectionBar>
      <InvalidSubmitDialog
        open={mixed}
        onOpenChange={setMixed}
        title={t('requisitions.approve.select-mixed-title')}
        description={t('requisitions.approve.select-mixed-description')}
        closeLabel={t('dialog.close')}
      />
    </>
  );
}
