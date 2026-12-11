import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, expect, it, vi } from 'vitest';
import { WorkspaceSlots } from '@/components/workspace/workspace-tabs';
import { useLoginData } from '@/features/auth/store/login-data';
import { deactivateInventoryStockCards } from '@/features/stock-events/api/physical-inventory-api';
import {
  eligibleInventoryProductsOptions,
  inventoryStockLinesOptions,
} from '@/features/stock-events/api/physical-inventory-queries';
import { PhysicalInventoryEditor } from '@/features/stock-events/components/physical-inventory-editor';
import { httpError } from '@/test-utils/http-error';

vi.mock('@/features/stock-events/api/physical-inventory-api', async (original) => ({
  ...(await original<typeof import('@/features/stock-events/api/physical-inventory-api')>()),
  deactivateInventoryStockCards: vi.fn(),
  fetchInventorySummaries: vi.fn(async () => []),
  fetchInventoryStockLines: vi.fn(async () => stock),
  fetchEligibleInventoryProducts: vi.fn(async () => stock),
}));
vi.mock('@/hooks/use-discard-guard', () => ({
  useDiscardGuard: () => ({
    dialog: {
      open: false,
      signingOut: false,
      external: false,
      onDiscard: vi.fn(),
      onKeepEditing: vi.fn(),
    },
  }),
}));
vi.mock('@/features/reference-data/api/api', () => ({ fetchValidReasons: vi.fn(async () => []) }));
vi.mock('@/features/stock-events/lib/physical-inventory-local', async (original) => ({
  ...(await original<typeof import('@/features/stock-events/lib/physical-inventory-local')>()),
  readInventoryLocal: vi.fn(),
  writeInventoryLocal: vi.fn(),
}));
const draft = { id: 'd', programId: 'p', facilityId: 'f', lineItems: [] };
const stock = ['A', 'B', 'C', 'D'].map((id, index) => ({
  orderable: { id, productCode: id, fullProductName: id, description: null, netContent: 1 },
  lot: null,
  stockCardId: id,
  stockOnHand: index === 2 ? 3 : 0,
  active: index !== 3,
}));
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(1000);
  vi.mocked(deactivateInventoryStockCards).mockResolvedValue(undefined);
  useLoginData
    .getState()
    .setLoginData({ referenceDataUserId: 'user', username: 'user', accessToken: 'token' });
});
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(inventoryStockLinesOptions(draft).queryKey, stock);
  client.setQueryData(eligibleInventoryProductsOptions(draft).queryKey, stock);
  const reload = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <WorkspaceSlots>
        <PhysicalInventoryEditor
          draft={draft}
          right="STOCK_INVENTORIES_EDIT"
          userId="user"
          username="user"
          facilityTypeId="type"
          canManageLots
          search={{ page: 1, keyword: undefined, size: 20, includeInactive: true }}
          onSearchChange={vi.fn()}
          onDeleted={vi.fn()}
          onSubmitted={vi.fn()}
          onReloadDraft={reload}
        />
      </WorkspaceSlots>
    </QueryClientProvider>,
  );
  return { reload };
}
async function selectAndConfirm() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('checkbox', { name: 'Select Page' }));
  expect(screen.getByRole('checkbox', { name: 'Select A' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Select B' })).toBeChecked();
  expect(screen.queryByRole('checkbox', { name: 'Select C' })).not.toBeInTheDocument();
  expect(screen.queryByRole('checkbox', { name: 'Select D' })).not.toBeInTheDocument();
  await user.click(
    screen.getByRole('button', { name: 'selv.physical-inventory.deactivate-selected' }),
  );
  expect(deactivateInventoryStockCards).not.toHaveBeenCalled();
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'selv.physical-inventory.deactivate-selected',
    }),
  );
}
it('selects only saved active zero-stock lines and deactivates them in one request', async () => {
  setup();
  await selectAndConfirm();
  await waitFor(() => expect(deactivateInventoryStockCards).toHaveBeenCalledWith(['A', 'B']));
});
it('reloads the draft and explains a missing stock card after an atomic 404 refusal', async () => {
  vi.mocked(deactivateInventoryStockCards).mockRejectedValueOnce(httpError(404));
  const error = vi.spyOn(toast, 'error');
  const { reload } = setup();
  await selectAndConfirm();
  await waitFor(() => expect(reload).toHaveBeenCalled());
  expect(error).toHaveBeenCalledWith('physical-inventory.deactivate-error-title', {
    description: 'selv.physical-inventory.deactivate-missing',
  });
});
