import { createFileRoute } from '@tanstack/react-router';
import { requireRouteRights } from '@/features/auth/lib/access';
import { datasetOptions, dhisListOptions } from '@/features/dhis2/api/queries';
import { DhisListPage, DhisListPending } from '@/features/dhis2/components/dhis-list';
import { dhisSearchSchema } from '@/features/dhis2/lib/search';
import { RIGHTS } from '@/lib/rights';

export const Route = createFileRoute(
  '/(protected)/_protected/administration/dhis2_/$serverId_/$datasetId',
)({
  staticData: { rights: [RIGHTS.manageDhis2], crumbKey: 'dhis2.elements' },
  validateSearch: dhisSearchSchema,
  loader: async ({ route, context: { queryClient }, params }) => {
    const permissions = await requireRouteRights(queryClient, route);
    queryClient.prefetchQuery(dhisListOptions('elements', params.serverId, params.datasetId));
    const dataset = await queryClient.ensureQueryData(
      datasetOptions(params.serverId, params.datasetId),
    );
    return { permissions, label: dataset.name };
  },
  pendingComponent: () => <DhisListPending level="elements" />,
  component: Page,
});
function Page() {
  const { serverId, datasetId } = Route.useParams();
  const data = Route.useLoaderData();
  return (
    <DhisListPage
      level="elements"
      search={Route.useSearch()}
      {...data}
      serverId={serverId}
      datasetId={datasetId}
    />
  );
}
