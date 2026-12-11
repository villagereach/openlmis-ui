import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, expect, it, vi } from 'vitest';
import { SelvDeleteDialog } from '@/components/shared/selv-delete-dialog';
import {
  addPeriodMapping,
  fetchPeriodMappings,
  fetchRemoteDataset,
  fetchServer,
  saveServer,
  syncDataset,
} from '@/features/dhis2/api/api';
import { DhisDialog } from '@/features/dhis2/components/dhis-dialog';
import {
  fetchMinimalFacilities,
  fetchProcessingPeriods,
  fetchProcessingSchedules,
} from '@/features/reference-data/api/api';
import { parsePermissions } from '@/lib/permissions';
import { httpError } from '@/test-utils/http-error';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/features/dhis2/api/api', () => ({
  fetchServer: vi.fn(),
  fetchRemoteDataset: vi.fn(),
  addPeriodMapping: vi.fn(),
  saveServer: vi.fn(),
  fetchPeriodMappings: vi.fn(),
  syncDataset: vi.fn(),
}));
vi.mock('@/features/reference-data/api/api', () => ({
  fetchMinimalFacilities: vi.fn(),
  fetchProcessingPeriods: vi.fn(),
  fetchProcessingSchedules: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
beforeEach(() => vi.resetAllMocks());
const permissions = parsePermissions([
  'MANAGE_DHIS2',
  'MANAGE_DHIS2_SUPERVISORY_NODES|one',
  'MANAGE_DHIS2_SUPERVISORY_NODES|two|p',
]);
it('edits a fresh server without revealing or pre-filling its stored password', async () => {
  vi.mocked(fetchServer).mockResolvedValue({
    id: 'server',
    name: 'Server',
    url: 'https://dhis.example',
    username: 'admin',
  });
  const close = vi.fn();
  renderPage(
    <DhisDialog
      level="servers"
      target="server"
      serverId=""
      datasetId=""
      permissions={permissions}
      onClose={close}
    />,
  );
  const user = userEvent.setup();
  const name = await screen.findByRole('textbox', { name: /dhis2.name/ });
  const password = document.querySelector('input[type="password"]');
  expect(password).toHaveValue('');
  await user.clear(name);
  await user.type(name, 'Renamed');
  await user.click(screen.getByRole('button', { name: 'selv-admin.save' }));
  await waitFor(() =>
    expect(saveServer).toHaveBeenCalledWith('server', {
      name: 'Renamed',
      url: 'https://dhis.example',
      username: 'admin',
      password: '',
    }),
  );
  await waitFor(() => expect(close).toHaveBeenCalled());
});
it('scopes Select All to the permitted facilities and the selected mapped period', async () => {
  vi.mocked(fetchPeriodMappings).mockResolvedValue([
    {
      id: 'period',
      name: 'January',
      source: 'Requisition',
      dhisPeriod: 'Monthly',
      processingPeriodId: 'p',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
    },
  ]);
  vi.mocked(fetchMinimalFacilities).mockResolvedValue(
    ['one', 'two', 'other'].map((id) => ({ id, name: id, code: id.toUpperCase(), active: true })),
  );
  const close = vi.fn();
  renderPage(
    <DhisDialog
      level="datasets"
      target="sync:dataset"
      serverId="server"
      datasetId=""
      permissions={permissions}
      onClose={close}
    />,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('combobox', { name: /dhis2.facility/ }));
  expect(screen.queryByRole('option', { name: /other/ })).not.toBeInTheDocument();
  await user.click(await screen.findByRole('option', { name: 'dhis2.select-all' }));
  await user.click(screen.getByRole('combobox', { name: /dhis2.processing-period/ }));
  await user.click(await screen.findByRole('option', { name: 'January' }));
  await user.click(screen.getByRole('button', { name: 'dhis2.sync' }));
  await waitFor(() =>
    expect(syncDataset).toHaveBeenCalledWith('server', 'dataset', 'period', ['ONE', 'TWO']),
  );
  await waitFor(() => expect(close).toHaveBeenCalled());
});
it('closes a refused server delete and shows the shared error toast', async () => {
  const remove = vi.fn().mockRejectedValue(httpError(400, { messageKey: 'dhis.delete.refused' }));
  const close = vi.fn();
  renderPage(
    <SelvDeleteDialog
      target="server"
      title="Delete Server"
      description="Remove server"
      remove={remove}
      queryKey={['dhis2']}
      onClose={close}
      focusAfterDelete={() => null}
    />,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'selv-admin.delete' }));
  await waitFor(() => expect(close).toHaveBeenCalled());
  expect(remove).toHaveBeenCalledWith('server', expect.anything());
  expect(toast.error).toHaveBeenCalledWith(
    'selv-admin.delete-error',
    expect.objectContaining({ description: expect.any(String) }),
  );
});
it('maps only the latest four periods of a selected schedule and clears a previous period when the schedule changes', async () => {
  vi.mocked(fetchRemoteDataset).mockResolvedValue({
    id: 'remote',
    displayName: 'Dataset',
    periodType: 'Monthly',
  });
  vi.mocked(fetchProcessingSchedules).mockResolvedValue([
    { id: 'schedule', code: 'S', name: 'Monthly' },
    { id: 'other', code: 'O', name: 'Other' },
  ]);
  vi.mocked(fetchProcessingPeriods).mockResolvedValue(
    [1, 2, 3, 4, 5].map((month) => ({
      id: `period-${month}`,
      name: `Month ${month}`,
      startDate: `2026-0${month}-01`,
      endDate: `2026-0${month}-28`,
      durationInMonths: 1,
      processingSchedule: { id: 'schedule' },
    })),
  );
  const close = vi.fn();
  renderPage(
    <DhisDialog
      level="datasets"
      target="period:dataset"
      serverId="server"
      datasetId=""
      permissions={parsePermissions(['MANAGE_DHIS2', 'MANAGE_DHIS2_PERIODS'])}
      onClose={close}
    />,
  );
  const user = userEvent.setup();
  await user.type(await screen.findByRole('textbox', { name: /dhis2.name/ }), 'Monthly Mapping');
  await user.click(screen.getByRole('combobox', { name: /dhis2.processing-schedule/ }));
  await user.click(await screen.findByRole('option', { name: 'Monthly' }));
  await user.click(screen.getByRole('combobox', { name: /dhis2.processing-period/ }));
  expect(screen.queryByRole('option', { name: /Month 1/ })).not.toBeInTheDocument();
  await user.click(await screen.findByRole('option', { name: /Month 5/ }));
  expect(screen.getByRole('textbox', { name: 'dhis2.start-date' })).toHaveValue('2026-05-01');
  await user.click(screen.getByRole('combobox', { name: /dhis2.processing-schedule/ }));
  await user.click(await screen.findByRole('option', { name: 'Other' }));
  expect(screen.getByRole('combobox', { name: /dhis2.processing-period/ })).toHaveValue('');
  await user.click(screen.getByRole('button', { name: 'selv-admin.save' }));
  expect(addPeriodMapping).not.toHaveBeenCalled();
  await user.click(screen.getByRole('combobox', { name: /dhis2.processing-schedule/ }));
  await user.click(await screen.findByRole('option', { name: 'Monthly' }));
  await user.click(screen.getByRole('combobox', { name: /dhis2.processing-period/ }));
  await user.click(await screen.findByRole('option', { name: /Month 5/ }));
  await user.click(screen.getByRole('button', { name: 'selv-admin.save' }));
  await waitFor(() =>
    expect(addPeriodMapping).toHaveBeenCalledWith('server', 'dataset', {
      name: 'Monthly Mapping',
      source: 'Requisition',
      dhisPeriod: 'Monthly',
      processingPeriodId: 'period-5',
      startDate: '2026-05-01',
      endDate: '2026-05-28',
    }),
  );
});
