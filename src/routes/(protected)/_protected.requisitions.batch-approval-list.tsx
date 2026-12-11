import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { ClipboardCheckIcon } from 'lucide-react';
import { type CSSProperties, Fragment, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ErrorFallback } from '@/components/app-shell/error-fallback';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import { DataTableHeaderLabel } from '@/components/data-table/data-table';
import { DataTableComboboxFilter } from '@/components/data-table/data-table-filters';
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
import { processingPeriodsOptions } from '@/features/reference-data/api/queries';
import { approveSelvSummary, selvSummaryOptions } from '@/features/requisitions/api/selv-batch-api';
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
  loader: async ({ context: { queryClient }, deps }) => {
    const access = await selvBatchAccess(queryClient, deps.program);
    const today = new Date();
    const endDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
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
  return (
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
            errorComponent={ErrorFallback}
            resetKey={endDate}
            pendingFallback={
              <div className="h-9">
                <Skeleton />
              </div>
            }
          >
            <SummaryPicker key={JSON.stringify(search)} programs={programs} endDate={endDate} />
          </QueryBoundary>
          {search.program && search.processingPeriod ? (
            <QueryBoundary
              errorComponent={ErrorFallback}
              resetKey={JSON.stringify(search)}
              pendingFallback={
                <div className="h-40">
                  <Skeleton />
                </div>
              }
            >
              <DistrictSummary program={search.program} period={search.processingPeriod} />
            </QueryBoundary>
          ) : (
            <p>{t('selv.batch.choose')}</p>
          )}
        </div>
      </WorkspaceContent>
    </Workspace>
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
  const [program, setProgram] = useState(search.program ?? '');
  const [period, setPeriod] = useState(search.processingPeriod ?? '');
  const { data: periods } = useSuspenseQuery(processingPeriodsOptions({ endDate }));
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      data-tour={TOUR_ANCHORS.selvBatchPicker}
      onSubmit={(event) => {
        event.preventDefault();
        if (program && period) void navigate({ search: { program, processingPeriod: period } });
      }}
    >
      <div className="min-w-52 flex-1">
        <DataTableComboboxFilter
          label={t('requisitions.filters.program')}
          value={program}
          options={programs.map((p) => ({ value: p.id, label: p.name ?? p.id }))}
          onValueChange={setProgram}
        />
      </div>
      <div className="min-w-52 flex-1">
        <DataTableComboboxFilter
          label={t('selv.filters.processing-period')}
          value={period}
          options={periods.map((p) => ({ value: p.id, label: p.name }))}
          onValueChange={setPeriod}
        />
      </div>
      <Button type="submit" disabled={!program || !period}>
        {t('facility-program.search')}
      </Button>
    </form>
  );
}
function DistrictSummary({ program, period }: { program: string; period: string }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(selvSummaryOptions(program, period));
  const online = useOnline();
  const running = useRef(false);
  const layout = useCardLayout<HTMLDivElement>();
  const [failures, setFailures] = useState<Map<string, string>>(new Map());
  const mutation = useSessionMutation({
    mutationFn: (district: string | undefined) =>
      approveSelvSummary(queryClient, summaryIds(data.summary, district)),
    onSuccess: ({ succeeded, failed, copyFailure }) => {
      if (copyFailure) toast.warning(t('requisitions.offline.unavailable-description'));
      setFailures(failed);
      if (succeeded.length)
        toast.success(t('requisitions.batch.approved', { count: succeeded.length }));
    },
    onSettled: () => {
      running.current = false;
    },
    onError: (error) => {
      reportApiError(error);
      const description = apiErrorText(error, 'error.description', t, { write: true });
      if (description !== null) toast.error(description);
    },
  });
  const number = new Intl.NumberFormat(i18n.language);
  const cost = new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const fields = ['stockOnHand', 'requestedQuantity', 'cost'] as const;
  const labels = ['selv.batch.stock', 'selv.batch.requested', 'selv.batch.cost'] as const;
  const busy = mutation.isPending || !online;
  const approve = (district?: string) => {
    if (running.current) return;
    running.current = true;
    mutation.mutate(district);
  };
  return (
    <>
      {[...failures].map(([id, reason]) => (
        <Alert key={id} variant="warning">
          <AlertDescription>
            {id}: {batchReasonText(batchReason(reason), t)}
          </AlertDescription>
        </Alert>
      ))}
      {!online && (
        <Alert variant="info">
          <AlertDescription>{t('offline.action-description')}</AlertDescription>
        </Alert>
      )}
      <div ref={layout.measure} data-tour={TOUR_ANCHORS.selvBatchSummary}>
        {layout.cards ? (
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
                <TableHead colSpan={3}>{t('selv.batch.total')}</TableHead>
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
      <WorkspaceFooter width="wide">
        <span />
        <div data-tour={TOUR_ANCHORS.selvBatchApprove}>
          <Button
            size="lg"
            disabled={busy || !summaryIds(data.summary).length}
            onClick={() => approve()}
          >
            {t('selv.batch.title')}
          </Button>
        </div>
      </WorkspaceFooter>
    </>
  );
}
