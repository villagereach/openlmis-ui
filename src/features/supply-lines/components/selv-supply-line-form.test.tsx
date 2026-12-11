import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  fetchMinimalFacilities,
  fetchPrograms,
  fetchSupervisoryNodes,
} from '@/features/reference-data/api/api';
import { fetchSupplyLine, saveSupplyLine } from '@/features/supply-lines/api/api';
import { SelvSupplyLineFormDialog } from '@/features/supply-lines/components/selv-supply-line-form';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/features/supply-lines/api/api', () => ({
  fetchSupplyLine: vi.fn(),
  saveSupplyLine: vi.fn(),
}));
vi.mock('@/features/reference-data/api/api', () => ({
  fetchMinimalFacilities: vi.fn(),
  fetchPrograms: vi.fn(),
  fetchSupervisoryNodes: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));
const id = '11111111-1111-4111-8111-111111111111';
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchPrograms).mockResolvedValue([
    { id: 'p', code: 'P', name: 'Program', active: true },
  ]);
  vi.mocked(fetchMinimalFacilities).mockResolvedValue([
    { id: 'f', code: 'F', name: 'Supplier', active: true },
  ]);
  vi.mocked(fetchSupervisoryNodes).mockResolvedValue([
    { id: 'n', code: 'NODE', name: 'Node Name' },
  ]);
  vi.mocked(fetchSupplyLine).mockResolvedValue({
    id,
    program: { id: 'p', name: 'Program' },
    supervisoryNode: { id: 'n', code: 'NODE' },
    supplyingFacility: { id: 'f', name: 'Supplier' },
    description: 'Old',
  });
});
it('keeps Program read-only on edit and sends node identity with the changed description', async () => {
  const onClose = vi.fn();
  renderPage(<SelvSupplyLineFormDialog target={id} onClose={onClose} />);
  const user = userEvent.setup();
  const description = await screen.findByRole('textbox', { name: 'supply-lines.view.description' });
  expect(await screen.findByRole('combobox', { name: /supply-lines.program/ })).toBeDisabled();
  expect(
    await screen.findByRole('combobox', { name: /supply-lines.supervisory-node/ }),
  ).toHaveValue('NODE');
  await user.clear(description);
  await user.type(description, 'New');
  await user.click(screen.getByRole('button', { name: 'selv-admin.save' }));
  await waitFor(() =>
    expect(saveSupplyLine).toHaveBeenCalledWith(
      {
        program: { id: 'p' },
        supervisoryNode: { id: 'n' },
        supplyingFacility: { id: 'f' },
        description: 'New',
      },
      id,
    ),
  );
  await waitFor(() => expect(onClose).toHaveBeenCalled());
});
it('requires the three references before creating', async () => {
  renderPage(<SelvSupplyLineFormDialog target="new" onClose={vi.fn()} />);
  const user = userEvent.setup();
  await screen.findByRole('combobox', { name: /supply-lines.program/ });
  await user.click(screen.getByRole('button', { name: 'selv-admin.save' }));
  expect(await screen.findAllByText('selv-admin.required')).toHaveLength(3);
  expect(saveSupplyLine).not.toHaveBeenCalled();
});
it('creates a line from the chosen references without a save confirmation', async () => {
  const onClose = vi.fn();
  renderPage(<SelvSupplyLineFormDialog target="new" onClose={onClose} />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('combobox', { name: /supply-lines.program/ }));
  await user.click(await screen.findByRole('option', { name: 'Program' }));
  await user.click(await screen.findByRole('combobox', { name: /supply-lines.supervisory-node/ }));
  await user.click(await screen.findByRole('option', { name: 'NODE' }));
  await user.click(screen.getByRole('button', { name: 'data-table.clear' }));
  await user.click(screen.getByRole('button', { name: 'selv-admin.save' }));
  expect(await screen.findAllByText('selv-admin.required')).toHaveLength(2);
  expect(saveSupplyLine).not.toHaveBeenCalled();
  await user.click(screen.getByRole('combobox', { name: /supply-lines.supervisory-node/ }));
  await user.click(await screen.findByRole('option', { name: 'NODE' }));
  await user.click(
    await screen.findByRole('combobox', { name: /supply-lines.supplying-facility/ }),
  );
  await user.click(await screen.findByRole('option', { name: /Supplier/ }));
  await user.click(screen.getByRole('button', { name: 'selv-admin.save' }));
  await waitFor(() =>
    expect(saveSupplyLine).toHaveBeenCalledWith(
      {
        program: { id: 'p' },
        supervisoryNode: { id: 'n' },
        supplyingFacility: { id: 'f' },
        description: '',
      },
      undefined,
    ),
  );
  await waitFor(() => expect(onClose).toHaveBeenCalled());
});
