import { QueryClient } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { toast } from 'sonner';
import { beforeEach, expect, it, vi } from 'vitest';
import { deleteInventoryItem } from '@/features/cce-inventory/api/api';
import { SelvInventoryDeleteDialog } from '@/features/cce-inventory/components/selv-inventory-delete-dialog';
import { queryKeys } from '@/lib/key-factory';
import { httpError } from '@/test-utils/http-error';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/features/cce-inventory/api/api', () => ({
  deleteInventoryItem: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
beforeEach(() => {
  vi.resetAllMocks();
});
function renderDelete(canEdit = true) {
  const onClose = vi.fn();
  const cache = new QueryClient();
  const invalidate = vi.spyOn(cache, 'invalidateQueries');
  renderPage(
    <SelvInventoryDeleteDialog
      target="item"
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
  expect(deleteInventoryItem).not.toHaveBeenCalled();
});
it('closes the confirmation and reports a server refusal in a toast', async () => {
  vi.mocked(deleteInventoryItem).mockRejectedValue(
    httpError(400, { messageKey: 'cce.error.referenced', message: 'Equipment has alerts' }),
  );
  const { onClose } = renderDelete();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'selv-admin.delete' }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(toast.error).toHaveBeenCalledWith('selv-admin.delete-error', {
    description: 'Equipment has alerts',
  });
});
