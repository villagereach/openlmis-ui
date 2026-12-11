import { createFileRoute } from '@tanstack/react-router';
import { requireRouteRights } from '@/features/auth/lib/access';
import { dhisListOptions } from '@/features/dhis2/api/queries';
import { DhisListPage, DhisListPending } from '@/features/dhis2/components/dhis-list';
import { dhisSearchSchema } from '@/features/dhis2/lib/search';
import { RIGHTS } from '@/lib/rights';

export const Route = createFileRoute('/(protected)/_protected/administration/dhis2')({
  staticData: { rights: [RIGHTS.manageDhis2] },
  validateSearch: dhisSearchSchema,
  loader: async ({ route, context: { queryClient } }) => {
    const permissions = await requireRouteRights(queryClient, route);
    queryClient.prefetchQuery(dhisListOptions('servers', '', ''));
    return { permissions };
  },
  pendingComponent: () => <DhisListPending level="servers" />,
  component: Page,
});
function Page() {
  const data = Route.useLoaderData();
  return <DhisListPage level="servers" search={Route.useSearch()} {...data} />;
}
