import { QueryClient } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { toast } from 'sonner';
import { beforeEach, expect, it, vi } from 'vitest';
import { deleteInventoryItem, fetchInventoryItem } from '@/features/cce-inventory/api/api';
import { SelvInventoryDeleteDialog } from '@/features/cce-inventory/components/selv-inventory-delete-dialog';
import type { InventoryItemRecord } from '@/features/cce-inventory/lib/types';
import { queryKeys } from '@/lib/key-factory';
import { httpError } from '@/test-utils/http-error';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/features/cce-inventory/api/api', () => ({
  fetchInventoryItem: vi.fn(),
  deleteInventoryItem: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const selection = { mode: 'my', facilityId: 'facility', programId: 'program' } as const;
const item = {
  id: 'item',
  facility: { id: 'facility' },
  program: { id: 'program' },
} as InventoryItemRecord;
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchInventoryItem).mockResolvedValue(item);
});
function renderDelete(canEdit = true) {
  const onClose = vi.fn();
  const cache = new QueryClient();
  const invalidate = vi.spyOn(cache, 'invalidateQueries');
  renderPage(
    <SelvInventoryDeleteDialog
      target="item"
      selection={selection}
      canEdit={canEdit}
      onClose={onClose}
      focusAfterDelete={createRef()}
    />,
    { queryClient: cache },
  );
  return { onClose, invalidate };
}
it('requires confirmation, then deletes and invalidates list and detail caches', async () => {
  const { onClose, invalidate } = renderDelete();
  const user = userEvent.setup();
  await screen.findByRole('alertdialog');
  expect(deleteInventoryItem).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'selv-admin.delete' }));
  await waitFor(() => expect(deleteInventoryItem).toHaveBeenCalledWith('item'));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.inventoryItems.all });
});
it('does not offer deletion without the scoped edit permission', async () => {
  renderDelete(false);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(fetchInventoryItem).not.toHaveBeenCalled();
  expect(deleteInventoryItem).not.toHaveBeenCalled();
});
it('rechecks the item pair and refuses an item moved to another facility', async () => {
  vi.mocked(fetchInventoryItem).mockResolvedValue({ ...item, facility: { id: 'other' } });
  const { onClose } = renderDelete();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'selv-admin.delete' }));
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
  expect(deleteInventoryItem).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});
it('keeps the confirmation open and reports a server refusal', async () => {
  vi.mocked(deleteInventoryItem).mockRejectedValue(
    httpError(400, { messageKey: 'cce.error.referenced', message: 'Equipment has alerts' }),
  );
  const { onClose } = renderDelete();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'selv-admin.delete' }));
  expect(await screen.findByText('Equipment has alerts')).toBeVisible();
  expect(toast.error).toHaveBeenCalledWith('selv-admin.delete-error', {
    description: 'Equipment has alerts',
  });
  expect(onClose).not.toHaveBeenCalled();
});
