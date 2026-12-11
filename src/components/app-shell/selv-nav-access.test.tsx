import { QueryClient } from '@tanstack/react-query';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useNavGroups } from '@/components/app-shell/nav-access';
import { permissionsOptions } from '@/features/auth/api/queries';
import { useLoginData } from '@/features/auth/store/login-data';
import { rolesOptions, userRecordOptions } from '@/features/reference-data/api/queries';
import { isNavParent } from '@/lib/config';
import { parsePermissions } from '@/lib/permissions';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/components/app-shell/device-work', () => ({
  useDeviceWork: () => ({ hasDeviceEvents: false }),
}));
function SummaryAccess() {
  const groups = useNavGroups();
  const links = groups
    .flatMap((group) => group.items)
    .flatMap((item) => (isNavParent(item) ? item.items : [item]));
  return (
    <>
      <output>
        {links.some((item) => item.to === '/requisitions/batch-approval-list')
          ? 'Available'
          : 'Hidden'}
      </output>
      <span data-testid="core-approve">
        {links.some((item) => item.to === '/requisitions/approve') ? 'Available' : 'Hidden'}
      </span>
    </>
  );
}
afterEach(cleanup);
it.each([
  [true, true],
  [true, false],
  [false, true],
  [false, false],
])('requires approval permission %s and a supervisory node %s', async (permission, supervisory) => {
  useLoginData.setState({ referenceDataUserId: 'u' });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(
    permissionsOptions('u').queryKey,
    parsePermissions(['REQUISITION_VIEW', ...(permission ? ['REQUISITION_APPROVE'] : [])]),
  );
  queryClient.setQueryData(userRecordOptions('u').queryKey, {
    id: 'u',
    username: 'user',
    firstName: 'User',
    lastName: 'Name',
    active: true,
    roleAssignments: [
      { roleId: 'approver', programId: 'p', ...(supervisory && { supervisoryNodeId: 'node' }) },
    ],
  });
  queryClient.setQueryData(rolesOptions().queryKey, [
    {
      id: 'approver',
      name: 'Approver',
      rights: [{ id: 'approve', name: 'REQUISITION_APPROVE', type: 'SUPERVISION' }],
    },
  ]);
  renderPage(<SummaryAccess />, {
    queryClient,
    routeStaticData: {
      '/requisitions/batch-approval-list': { rights: ['REQUISITION_APPROVE'] },
      '/requisitions/approve': { rights: ['REQUISITION_APPROVE'] },
    },
  });
  expect(await screen.findByRole('status')).toHaveTextContent(
    permission && supervisory ? 'Available' : 'Hidden',
  );
  expect(screen.getByTestId('core-approve')).toHaveTextContent(permission ? 'Available' : 'Hidden');
  queryClient.clear();
});
