import { QueryClient } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { toast } from 'sonner';
import { expect, it, vi } from 'vitest';
import { SelvDeleteDialog } from '@/components/shared/selv-delete-dialog';
import { renderPage } from '@/test-utils/render-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

it('invalidates an already deleted row while closing and showing the refusal toast', async () => {
  const cache = new QueryClient();
  const key = ['selv-delete-list'];
  cache.setQueryData(key, [{ id: 'gone' }]);
  const close = vi.fn();
  const error = new AxiosError('Gone', undefined, undefined, undefined, { status: 404 } as never);
  renderPage(
    <SelvDeleteDialog
      target="gone"
      title="Delete"
      description="Remove row"
      remove={vi.fn().mockRejectedValue(error)}
      queryKey={key}
      onClose={close}
      focusAfterDelete={() => null}
    />,
    { queryClient: cache },
  );
  await userEvent.setup().click(await screen.findByRole('button', { name: 'selv-admin.delete' }));
  await waitFor(() => expect(close).toHaveBeenCalled());
  expect(toast.error).toHaveBeenCalled();
  expect(cache.getQueryState(key)?.isInvalidated).toBe(true);
});
