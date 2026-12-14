import { QueryClient } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { dhisListOptions } from '@/features/dhis2/api/queries';
import { DhisListPage } from '@/features/dhis2/components/dhis-list';
import { parsePermissions } from '@/lib/permissions';
import { renderPage } from '@/test-utils/render-page';

afterEach(() => vi.restoreAllMocks());
it('offers dataset mapping and scoped synchronization, withholding period mapping without its separate right', async () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 1000, 800),
  );
  const cache = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  cache.setQueryData(dhisListOptions('datasets', 'server', '').queryKey, [
    {
      id: 'dataset',
      name: 'Monthly Vaccines',
      dhisDatasetId: 'remote',
      cronExpression: 'MONTHLY',
      timeOffset: 0,
    },
  ]);
  renderPage(
    <DhisListPage
      level="datasets"
      serverId="server"
      search={{}}
      permissions={parsePermissions(['MANAGE_DHIS2'])}
      label="Server"
    />,
    { queryClient: cache },
  );
  await userEvent.setup().click(await screen.findByRole('button', { name: /dhis2.actions-for/ }));
  expect(await screen.findByRole('menuitem', { name: 'dhis2.map-elements' })).toBeVisible();
  expect(screen.getByRole('menuitem', { name: 'dhis2.sync' })).toBeVisible();
  expect(screen.getByRole('menuitem', { name: 'selv-admin.delete' })).toBeVisible();
  expect(screen.queryByRole('menuitem', { name: 'dhis2.map-periods' })).not.toBeInTheDocument();
});
