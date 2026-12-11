import { useSuspenseQuery } from '@tanstack/react-query';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { createFileRoute } from '@tanstack/react-router';
import { BanknoteIcon, PlusIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/components/app-shell/list-error';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import { formatTimestamp } from '@/components/form/date-value';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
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
import { currentRateOptions, exchangeRatesOptions } from '@/features/exchange-rates/api/queries';
import { ExchangeRateFormDialog } from '@/features/exchange-rates/components/exchange-rate-form';
import {
  ExchangeRateHistory,
  ExchangeRateHistorySkeleton,
} from '@/features/exchange-rates/components/exchange-rate-history';
import { type RateSearch, ratesSearchSchema } from '@/features/exchange-rates/lib/search';
import { deploymentTimeZoneOptions } from '@/features/reference-data/api/queries';
import { useCardLayout } from '@/hooks/use-card-view';
import { useDeploymentTimeZone } from '@/hooks/use-deployment-time-zone';
import { useSearchNavigation } from '@/hooks/use-search-navigation';
import { RIGHTS } from '@/lib/rights';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

const CLOSED = { rate: undefined };
export const Route = createFileRoute('/(protected)/_protected/administration/exchange-rates')({
  staticData: { rights: [RIGHTS.exchangeRateManage] },
  validateSearch: ratesSearchSchema,
  loader: async ({ route, context: { queryClient } }) => {
    await requireRouteRights(queryClient, route);
    queryClient.prefetchQuery(deploymentTimeZoneOptions());
    queryClient.prefetchQuery(currentRateOptions());
    queryClient.prefetchQuery(exchangeRatesOptions());
  },
  pendingComponent: ExchangeRatesPending,
  component: ExchangeRatesPage,
});
function RateError({ error, reset }: ErrorComponentProps) {
  const { t } = useTranslation();
  return (
    <ListError
      error={error}
      reset={reset}
      title={t('error.title')}
      description={t('exchange-rates.load-error')}
    />
  );
}
function ExchangeRatesPage() {
  const search = Route.useSearch();
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  const { updateSearch, openDialog, closeDialog } = useSearchNavigation<RateSearch>(CLOSED);
  return (
    <Workspace>
      <ExchangeRatesHeader onAdd={() => openDialog({ rate: 'new' })} />
      <WorkspaceContent>
        <div className="flex flex-col gap-4" ref={measure}>
          <div data-tour={TOUR_ANCHORS.exchangeRateCurrent}>
            <QueryBoundary
              resetKey="current-rate"
              errorComponent={RateError}
              pendingFallback={<CurrentRateSkeleton />}
            >
              <CurrentRate />
            </QueryBoundary>
          </div>
          <QueryBoundary
            resetKey="rate-history"
            errorComponent={RateError}
            pendingFallback={<ExchangeRateHistorySkeleton cards={cards} search={search} />}
          >
            <ExchangeRateHistory cards={cards} search={search} onSearchChange={updateSearch} />
          </QueryBoundary>
        </div>
      </WorkspaceContent>
      <ExchangeRateFormDialog open={search.rate === 'new'} onClose={closeDialog} />
    </Workspace>
  );
}
function CurrentRate() {
  const { t, i18n } = useTranslation();
  const { data } = useSuspenseQuery(currentRateOptions());
  const timeZone = useDeploymentTimeZone();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('exchange-rates.current')}</CardTitle>
        <CardDescription>
          {data
            ? `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(data.rate)} MZN / USD`
            : t('exchange-rates.no-current')}
        </CardDescription>
      </CardHeader>
      {data && (
        <CardContent>
          <dl className="grid gap-4 @2xl/main:grid-cols-2">
            <div>
              <dt className="text-muted-foreground text-sm">{t('exchange-rates.valid-from')}</dt>
              <dd className="font-medium">
                {formatTimestamp(data.validFrom, i18n.language, { time: 'short', timeZone })}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-sm">{t('exchange-rates.entered-by')}</dt>
              <dd className="font-medium">{data.createdByName}</dd>
            </div>
          </dl>
        </CardContent>
      )}
    </Card>
  );
}

function ExchangeRatesHeader({
  onAdd,
  disabled = false,
}: {
  onAdd?: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <WorkspaceHeader>
      <WorkspaceHeading>
        <WorkspaceIcon>
          <BanknoteIcon />
        </WorkspaceIcon>
        <WorkspaceTitle>{t('exchange-rates.title')}</WorkspaceTitle>
        <WorkspaceDescription>{t('exchange-rates.description')}</WorkspaceDescription>
      </WorkspaceHeading>
      <WorkspaceActions>
        <Button size="lg" data-tour={TOUR_ANCHORS.listCreate} onClick={onAdd} disabled={disabled}>
          <PlusIcon data-icon="inline-start" />
          {t('exchange-rates.new')}
        </Button>
      </WorkspaceActions>
    </WorkspaceHeader>
  );
}
function CurrentRateSkeleton() {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('exchange-rates.current')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-16">
          <Skeleton fill />
        </div>
      </CardContent>
    </Card>
  );
}
function ExchangeRatesPending() {
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  return (
    <Workspace>
      <ExchangeRatesHeader disabled />
      <WorkspaceContent>
        <div className="flex flex-col gap-4" ref={measure}>
          <CurrentRateSkeleton />
          <ExchangeRateHistorySkeleton cards={cards} search={{}} />
        </div>
      </WorkspaceContent>
    </Workspace>
  );
}
