import { useStore } from '@tanstack/react-form';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, type ErrorComponentProps, Link } from '@tanstack/react-router';
import { ClipboardCheckIcon, SearchIcon } from 'lucide-react';
import { type CSSProperties, Fragment, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ListError } from '@/components/app-shell/list-error';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import {
  DataTableCard,
  DataTableEmpty,
  DataTableHeaderLabel,
} from '@/components/data-table/data-table';
import { toDateValue } from '@/components/form/date-value';
import { useAppForm } from '@/components/form/form';
import {
  SelectorFrame,
  SelectorSkeletonField,
} from '@/components/pickers/facility-program-selector/facility-program-selector';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Workspace,
  WorkspaceContent,
  WorkspaceDescription,
  WorkspaceFooter,
  WorkspaceHeader,
  WorkspaceHeading,
  WorkspaceIcon,
  WorkspaceTitle,
} from '@/components/workspace/workspace';
import { requireRouteRights } from '@/features/auth/lib/access';
import { processingPeriodsOptions } from '@/features/reference-data/api/queries';
import { selvSummaryOptions } from '@/features/requisitions/api/queries';
import { approveSelvSummary } from '@/features/requisitions/api/selv-batch-api';
import { SelvSummaryCards } from '@/features/requisitions/components/selv-summary-cards';
import { batchReason, batchReasonText } from '@/features/requisitions/lib/batch-reason';
import { selvBatchSearchSchema, summaryIds } from '@/features/requisitions/lib/selv-batch-summary';
import { useCardLayout } from '@/hooks/use-card-view';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText } from '@/lib/api-error';
import { useOnline } from '@/lib/online';
import { reportApiError } from '@/lib/report-error';
import { RIGHTS } from '@/lib/rights';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';
import { selvBatchAccess } from '@/routes/-selv-batch-access';

export const Route = createFileRoute('/(protected)/_protected/requisitions/batch-approval-list')({
  staticData: { rights: [RIGHTS.requisitionApprove] },
  validateSearch: selvBatchSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ route, context: { queryClient }, deps }) => {
    await requireRouteRights(queryClient, route);
    const access = await selvBatchAccess(queryClient, deps.program);
    const endDate = toDateValue(new Date());
    queryClient.prefetchQuery(processingPeriodsOptions({ endDate }));
    if (deps.program && deps.processingPeriod)
      queryClient.prefetchQuery(selvSummaryOptions(deps.program, deps.processingPeriod));
    return { ...access, endDate };
  },
  component: BatchApprovalPage,
});
function BatchApprovalPage() {
  const { t } = useTranslation();
  const { programs, endDate } = Route.useLoaderData();
  const search = Route.useSearch();
  const approval = useSummaryApproval();
  return (
    <>
      <Workspace width="wide">
        <WorkspaceHeader>
          <WorkspaceHeading>
            <WorkspaceIcon>
              <ClipboardCheckIcon />
            </WorkspaceIcon>
            <WorkspaceTitle>{t('selv.batch.title')}</WorkspaceTitle>
            <WorkspaceDescription>{t('selv.batch.description')}</WorkspaceDescription>
          </WorkspaceHeading>
        </WorkspaceHeader>
        <WorkspaceContent>
          <div className="flex flex-col gap-4">
            <QueryBoundary
              errorComponent={SummaryError}
              resetKey={endDate}
              pendingFallback={<SummaryPickerSkeleton />}
            >
              <SummaryPicker key={JSON.stringify(search)} programs={programs} endDate={endDate} />
            </QueryBoundary>
            {search.program && search.processingPeriod ? (
              <QueryBoundary
                errorComponent={SummaryError}
                resetKey={JSON.stringify(search)}
                pendingFallback={
                  <div aria-busy className="h-40">
                    <Skeleton fill />
                  </div>
                }
              >
                <DistrictSummary
                  program={search.program}
                  period={search.processingPeriod}
                  approval={approval}
                />
              </QueryBoundary>
            ) : (
              <DataTableCard>
                <DataTableEmpty
                  icon={<ClipboardCheckIcon />}
                  title={t('requisitions.view.search-pending-title')}
                  description={t('selv.batch.choose')}
                />
              </DataTableCard>
            )}
          </div>
        </WorkspaceContent>
      </Workspace>
      {search.program && search.processingPeriod && (
        <ApproveAllFooter
          program={search.program}
          period={search.processingPeriod}
          approval={approval}
        />
      )}
    </>
  );
}
function SummaryError({ error, reset }: ErrorComponentProps) {
  const { t } = useTranslation();
  return (
    <ListError
      error={error}
      reset={reset}
      title={t('requisitions.view.error-title')}
      description={t('requisitions.view.error-description')}
    />
  );
}
function SummaryPickerSkeleton() {
  const { t } = useTranslation();
  return (
    <div aria-busy>
      <SelectorFrame
        search={
          <div className="h-9 w-full @3xl/main:w-24">
            <Skeleton fill />
          </div>
        }
      >
        <SelectorSkeletonField label={t('requisitions.filters.program')} required={false} />
        <SelectorSkeletonField label={t('selv.filters.processing-period')} required={false} />
      </SelectorFrame>
    </div>
  );
}
type SummaryApproval = ReturnType<typeof useSummaryApproval>;
function useSummaryApproval() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const online = useOnline();
  const running = useRef(false);
  const [failures, setFailures] = useState<Map<string, string>>(new Map());
  const mutation = useSessionMutation({
    mutationFn: (ids: string[]) => approveSelvSummary(queryClient, ids),
    onSuccess: ({ succeeded, failed, copyFailure }) => {
      if (copyFailure)
        toast.warning(t('requisitions.offline.unavailable-label'), {
          description: t('requisitions.offline.unavailable-description'),
        });
      setFailures(failed);
      if (succeeded.length)
        toast.success(t('requisitions.batch.approved', { count: succeeded.length }), {
          description: t('requisitions.batch.approved-description'),
        });
    },
    onSettled: () => {
      running.current = false;
    },
    onError: (error) => {
      reportApiError(error);
      const description = apiErrorText(error, 'error.description', t, { write: true });
      if (description !== null) toast.error(t('selv.batch.approve-failed'), { description });
    },
  });
  return {
    failures,
    busy: mutation.isPending || !online,
    approve: (ids: string[]) => {
      if (running.current) return;
      running.current = true;
      mutation.mutate(ids);
    },
  };
}
function ApproveAllFooter({
  program,
  period,
  approval,
}: {
  program: string;
  period: string;
  approval: SummaryApproval;
}) {
  const { t } = useTranslation();
  const { data } = useQuery(selvSummaryOptions(program, period));
  if (!data) return null;
  const ids = summaryIds(data.summary);
  return (
    <WorkspaceFooter width="wide">
      <span />
      <div data-tour={TOUR_ANCHORS.selvBatchApprove}>
        <Button
          size="lg"
          disabled={approval.busy || !ids.length}
          onClick={() => approval.approve(ids)}
        >
          {t('selv.batch.title')}
        </Button>
      </div>
    </WorkspaceFooter>
  );
}
function SummaryPicker({
  programs,
  endDate,
}: {
  programs: { id: string; name?: string | null }[];
  endDate: string;
}) {
  const { t } = useTranslation();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: periods } = useSuspenseQuery(processingPeriodsOptions({ endDate }));
  const form = useAppForm({
    defaultValues: {
      program: search.program ?? null,
      period: search.processingPeriod ?? null,
    } as { program: string | null; period: string | null },
    onSubmit: ({ value }) => {
      if (value.program && value.period)
        void navigate({ search: { program: value.program, processingPeriod: value.period } });
    },
  });
  const ready = useStore(form.store, (state) => !!state.values.program && !!state.values.period);
  const programLabel = t('requisitions.filters.program');
  const periodLabel = t('selv.filters.processing-period');
  return (
    <form
      noValidate
      data-tour={TOUR_ANCHORS.selvBatchPicker}
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <SelectorFrame
        search={
          <Button type="submit" size="lg" disabled={!ready}>
            <SearchIcon data-icon="inline-start" />
            {t('facility-program.search')}
          </Button>
        }
      >
        <form.AppField name="program" key="program">
          {(field) => (
            <field.ComboboxField
              label={programLabel}
              items={programs.map((p) => ({ value: p.id, label: p.name ?? p.id }))}
              clearLabel={t('data-table.clear-filter', { label: programLabel })}
              emptyMessage={t('data-table.no-matches')}
              limit={-1}
              size="lg"
            />
          )}
        </form.AppField>
        <form.AppField name="period" key="period">
          {(field) => (
            <field.ComboboxField
              label={periodLabel}
              items={periods.map((p) => ({ value: p.id, label: p.name }))}
              clearLabel={t('data-table.clear-filter', { label: periodLabel })}
              emptyMessage={t('data-table.no-matches')}
              limit={-1}
              size="lg"
            />
          )}
        </form.AppField>
      </SelectorFrame>
    </form>
  );
}
function DistrictSummary({
  program,
  period,
  approval,
}: {
  program: string;
  period: string;
  approval: SummaryApproval;
}) {
  const { t, i18n } = useTranslation();
  const { data } = useSuspenseQuery(selvSummaryOptions(program, period));
  const online = useOnline();
  const layout = useCardLayout<HTMLDivElement>();
  const number = new Intl.NumberFormat(i18n.language);
  const cost = new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const fields = ['stockOnHand', 'requestedQuantity', 'cost'] as const;
  const labels = ['selv.batch.stock', 'selv.batch.requested', 'selv.batch.cost'] as const;
  const { busy } = approval;
  const approve = (district: string) => approval.approve(summaryIds(data.summary, district));
  const failureLines = [
    ...new Set(
      [...approval.failures].map(([id, reason]) =>
        t('requisitions.batch.failure-line', {
          requisition:
            Object.entries(data.summary.districtRequisitionIds).find(([, ids]) =>
              ids.includes(id),
            )?.[0] ?? id,
          reason: batchReasonText(batchReason(reason), t),
        }),
      ),
    ),
  ];
  return (
    <>
      {failureLines.length > 0 && (
        <Alert variant="warning">
          <AlertDescription>
            <ul className="flex flex-col gap-1">
              {failureLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      {!online && (
        <Alert variant="info">
          <AlertDescription>{t('offline.action-description')}</AlertDescription>
        </Alert>
      )}
      <div ref={layout.measure} data-tour={TOUR_ANCHORS.selvBatchSummary}>
        {data.rows.length === 0 ? (
          <DataTableEmpty
            icon={<ClipboardCheckIcon />}
            title={t('requisitions.approve.empty')}
            description={t('requisitions.approve.empty-description')}
          />
        ) : layout.cards ? (
          <SelvSummaryCards
            requisitionIds={data.summary.districtRequisitionIds}
            data={data}
            program={program}
            period={period}
            disabled={busy}
            onApprove={approve}
          />
        ) : (
          <Table
            layout="fixed"
            width="columns"
            style={
              { '--table-width': `${26 + 30 * (data.districts.length + 1)}rem` } as CSSProperties
            }
          >
            <colgroup>
              <col className="w-40" />
              <col className="w-64" />
              {[...data.districts, '__total'].flatMap((district) =>
                fields.map((field) => <col key={`${district}:${field}`} className="w-40" />),
              )}
            </colgroup>
            <TableHeader>
              <TableRow surface="muted" pinned>
                <TableHead sticky rowSpan={2}>
                  <DataTableHeaderLabel>{t('lots.product-code')}</DataTableHeaderLabel>
                </TableHead>
                <TableHead sticky stickyOffset="10rem" rowSpan={2}>
                  <DataTableHeaderLabel>{t('lots.product-name')}</DataTableHeaderLabel>
                </TableHead>
                {data.districts.map((district) => (
                  <TableHead key={district} colSpan={3}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="whitespace-normal">{district}</span>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          disabled={busy}
                          nativeButton={false}
                          render={
                            <Link
                              to="/requisitions/selv-approval-list"
                              search={{ district, program, processingPeriod: period }}
                            />
                          }
                        >
                          {t('selv.batch.edit')}
                        </Button>
                        <Button
                          disabled={busy || !summaryIds(data.summary, district).length}
                          onClick={() => approve(district)}
                        >
                          {t('selv.batch.title')}
                        </Button>
                      </div>
                    </div>
                  </TableHead>
                ))}
                <TableHead colSpan={3}>
                  <DataTableHeaderLabel>{t('selv.batch.total')}</DataTableHeaderLabel>
                </TableHead>
              </TableRow>
              <TableRow surface="muted" pinned>
                {[...data.districts, '__total'].flatMap((district) =>
                  labels.map((key) => (
                    <TableHead key={`${district}:${key}`}>
                      <DataTableHeaderLabel>{t(key)}</DataTableHeaderLabel>
                    </TableHead>
                  )),
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((row) => (
                <TableRow key={row.product.id} pinned>
                  <TableCell sticky>
                    <div className="truncate" title={row.product.productCode}>
                      {row.product.productCode}
                    </div>
                  </TableCell>
                  <TableCell sticky stickyOffset="10rem">
                    <div className="whitespace-normal">{row.product.fullProductName}</div>
                  </TableCell>
                  {[
                    ...data.districts.map((district) => ({
                      id: district,
                      cell: row.districts[district],
                    })),
                    { id: '__total', cell: row.total },
                  ].flatMap(({ id, cell }) =>
                    fields.map((field) => (
                      <TableCell key={`${id}:${field}`}>
                        {cell ? (field === 'cost' ? cost : number).format(cell[field]) : null}
                      </TableCell>
                    )),
                  )}
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow pinned>
                <TableCell sticky colSpan={2}>
                  {t('selv.batch.cost')}
                </TableCell>
                {data.districts.map((district) => (
                  <Fragment key={district}>
                    <TableCell colSpan={2} />
                    <TableCell>{cost.format(data.districtCosts[district])}</TableCell>
                  </Fragment>
                ))}
                <TableCell colSpan={2} />
                <TableCell>{cost.format(data.cost)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </div>
    </>
  );
}
