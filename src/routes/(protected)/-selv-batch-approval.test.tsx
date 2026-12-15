import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  type AnyRouter,
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useLoginData } from '@/features/auth/store/login-data';
import { approveSelvSummary, fetchSelvDistrict } from '@/features/requisitions/api/selv-batch-api';
import { getSessionScope } from '@/lib/session-scope';
import { Route as SummaryRoute } from '@/routes/(protected)/_protected.requisitions.batch-approval-list';
import { Route as DistrictRoute } from '@/routes/(protected)/_protected.requisitions.selv-approval-list';

const program = '11111111-1111-4111-8111-111111111111';
const period = '22222222-2222-4222-8222-222222222222';
const summary = {
  program: { id: program },
  processingPeriod: { id: period },
  lineItems: [],
  districtRequisitionIds: { North: ['r', 'r'], South: ['s'] },
  districtSupervisoryNodeIds: { North: ['node'], South: ['node'] },
};
vi.mock('@/components/app-shell/nav-access', () => ({ useCanOpen: () => () => true }));
vi.mock('@/features/auth/api/api', () => ({
  fetchPermissionStrings: vi.fn(async () => ['REQUISITION_APPROVE']),
}));
vi.mock('@/lib/locale-settings-api', () => ({
  fetchCurrencySettings: vi.fn(async () => ({ timeZoneId: 'UTC' })),
}));
vi.mock('@/features/reference-data/api/api', () => ({
  fetchUserRecord: vi.fn(async () => ({
    id: 'user',
    roleAssignments: [{ roleId: 'role', programId: program, supervisoryNodeId: 'node' }],
  })),
  fetchRoles: vi.fn(async () => [{ id: 'role', rights: [{ name: 'REQUISITION_APPROVE' }] }]),
  fetchUserPrograms: vi.fn(async () => [{ id: program, name: 'Vaccines' }]),
  fetchProcessingPeriods: vi.fn(async () => [{ id: period, name: 'January' }]),
  storedTimeZone: vi.fn(() => 'UTC'),
}));
vi.mock('@/features/requisitions/api/selv-batch-api', async (original) => ({
  ...(await original<typeof import('@/features/requisitions/api/selv-batch-api')>()),
  approveSelvSummary: vi.fn(async () => ({
    succeeded: ['r'],
    failed: new Map(),
    copyFailure: false,
  })),
  fetchSelvSummary: vi.fn(async () => summary),
  fetchSelvDistrict: vi.fn(),
}));
vi.mock('@/features/requisitions/api/queries', async (original) => ({
  ...(await original<typeof import('@/features/requisitions/api/queries')>()),
  selvSummaryOptions: (p: string, periodId: string) => ({
    queryKey: ['summary', p, periodId],
    queryFn: async () => ({
      summary,
      districts: ['North', 'South'],
      rows: [
        {
          product: { id: 'product', productCode: 'VAC', fullProductName: 'Vaccine' },
          districts: { North: { stockOnHand: 3, requestedQuantity: 4, cost: 8 } },
          total: { stockOnHand: 3, requestedQuantity: 4, cost: 8 },
        },
      ],
      districtCosts: { North: 8, South: 0 },
      cost: 8,
    }),
  }),
}));
const record = (id: string) => ({
  id,
  program: { id: program, name: 'Vaccines' },
  facility: { id: id, code: id, name: `Clinic ${id}` },
  processingPeriod: { id: period, name: 'January' },
  status: 'AUTHORIZED' as const,
  emergency: false,
});
async function open(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()();
  const group = createRoute({ getParentRoute: () => root, id: '(protected)' });
  const layout = createRoute({ getParentRoute: () => group, id: '_protected' });
  const routes = [
    ['requisitions/batch-approval-list', SummaryRoute],
    ['requisitions/selv-approval-list', DistrictRoute],
  ].map(([path, source]) =>
    createRoute({
      getParentRoute: () => layout,
      path,
      ...(typeof source !== 'string'
        ? {
            validateSearch: source.options.validateSearch,
            loaderDeps: source.options.loaderDeps,
            loader: source.options.loader,
            staticData: source.options.staticData,
            component: source.options.component,
          }
        : {}),
    } as never),
  );
  routes.push(
    createRoute({
      getParentRoute: () => layout,
      path: 'requisitions/approve/batch',
      component: () => <p>Batch editor</p>,
    } as never),
  );
  routes.push(
    createRoute({
      getParentRoute: () => layout,
      path: 'requisitions/view/$requisitionId',
      component: () => <p>Single editor</p>,
    } as never),
  );
  const router = createRouter({
    routeTree: root.addChildren([group.addChildren([layout.addChildren(routes)])]),
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  } as never) as AnyRouter;
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
    { onCaughtError: () => {} },
  );
  await act(async () => {
    await router.load();
  });
  return { router, queryClient };
}
beforeEach(() => {
  vi.clearAllMocks();
  useLoginData.setState({ referenceDataUserId: 'user' });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width: 1200,
  } as DOMRect);
  vi.mocked(fetchSelvDistrict).mockResolvedValue([record('r')]);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('approves one district or all districts immediately without confirmation', async () => {
  const user = userEvent.setup();
  const { queryClient } = await open(
    `/requisitions/batch-approval-list?program=${program}&processingPeriod=${period}`,
  );
  const buttons = await screen.findAllByRole('button', { name: 'selv.batch.title' });
  await user.click(buttons[0]);
  await waitFor(() => expect(approveSelvSummary).toHaveBeenLastCalledWith(queryClient, ['r']));
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  await user.click(buttons[2]);
  await waitFor(() => expect(approveSelvSummary).toHaveBeenLastCalledWith(queryClient, ['r', 's']));
  queryClient.clear();
});
it('carries the district return search and selected records into the warm batch opening', async () => {
  const user = userEvent.setup();
  const { router, queryClient } = await open(
    `/requisitions/selv-approval-list?district=North&program=${program}&processingPeriod=${period}&dir=asc`,
  );
  await screen.findByText(/Clinic r/);
  const checkboxes = screen.getAllByRole('checkbox');
  await user.click(checkboxes[1]);
  await user.click(
    await screen.findByRole('button', { name: /requisitions\.approve\.view-selected/ }),
  );
  await screen.findByText('Batch editor');
  expect(router.state.location.state).toMatchObject({
    requisitionReturn: {
      to: '/requisitions/selv-approval-list',
      search: { district: 'North', program, processingPeriod: period, dir: 'asc' },
    },
    requisitionBatchRecords: [record('r')],
    requisitionBatchSession: getSessionScope(),
  });
  queryClient.clear();
});
it('keeps district page and sort when opening one requisition', async () => {
  vi.mocked(fetchSelvDistrict).mockResolvedValue(
    Array.from({ length: 11 }, (_, i) => record(`r${i}`)),
  );
  const user = userEvent.setup();
  const { router, queryClient } = await open(
    `/requisitions/selv-approval-list?district=North&program=${program}&processingPeriod=${period}&page=2&dir=asc`,
  );
  await user.click(await screen.findByRole('button', { name: 'requisitions.view.action-name' }));
  await screen.findByText('Single editor');
  expect(router.state.location.state.requisitionReturn).toMatchObject({
    to: '/requisitions/selv-approval-list',
    search: { district: 'North', program, processingPeriod: period, page: 2, dir: 'asc' },
  });
  queryClient.clear();
});

it('keeps district values and actions reachable on a phone', async () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width: 320,
  } as DOMRect);
  const user = userEvent.setup();
  const { queryClient } = await open(
    `/requisitions/batch-approval-list?program=${program}&processingPeriod=${period}`,
  );
  await screen.findAllByRole('heading', { name: 'VAC - Vaccine' });
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.getAllByText('selv.batch.stock')).toHaveLength(2);
  expect(screen.getAllByText('selv.batch.requested')).toHaveLength(2);
  await user.click(screen.getAllByRole('button', { name: 'selv.batch.title' })[0]);
  await waitFor(() => expect(approveSelvSummary).toHaveBeenLastCalledWith(queryClient, ['r']));
  queryClient.clear();
});
