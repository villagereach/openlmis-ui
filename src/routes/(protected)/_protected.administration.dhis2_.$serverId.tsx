import { createFileRoute } from '@tanstack/react-router';
import { requireRouteRights } from '@/features/auth/lib/access';
import { dhisListOptions, serverOptions } from '@/features/dhis2/api/queries';
import { DhisListPage, DhisListPending } from '@/features/dhis2/components/dhis-list';
import { dhisSearchSchema } from '@/features/dhis2/lib/search';
import { RIGHTS } from '@/lib/rights';

export const Route = createFileRoute('/(protected)/_protected/administration/dhis2_/$serverId')({
  staticData: { rights: [RIGHTS.manageDhis2], crumbKey: 'dhis2.datasets' },
  validateSearch: dhisSearchSchema,
  loader: async ({ route, context: { queryClient }, params }) => {
    const permissions = await requireRouteRights(queryClient, route);
    queryClient.prefetchQuery(dhisListOptions('datasets', params.serverId, ''));
    const server = await queryClient.ensureQueryData(serverOptions(params.serverId));
    return { permissions, label: server.name };
  },
  pendingComponent: () => <DhisListPending level="datasets" />,
  component: Page,
});
function Page() {
  const { serverId } = Route.useParams();
  const data = Route.useLoaderData();
  return <DhisListPage level="datasets" search={Route.useSearch()} {...data} serverId={serverId} />;
}
