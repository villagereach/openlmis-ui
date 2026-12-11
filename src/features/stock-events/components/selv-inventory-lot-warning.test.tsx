import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { quantityValue } from '@/components/form/quantity-value';
import { WorkspaceSlots } from '@/components/workspace/workspace-tabs';
import { useLoginData } from '@/features/auth/store/login-data';
import {
  createPhysicalInventoryLot,
  fetchExistingInventoryLotCodes,
  savePhysicalInventory,
  submitPhysicalInventory,
} from '@/features/stock-events/api/physical-inventory-api';
import { eligibleInventoryProductsOptions } from '@/features/stock-events/api/physical-inventory-queries';
import { InventoryActions } from '@/features/stock-events/components/inventory-actions';
import { buildInventoryLines } from '@/features/stock-events/lib/physical-inventory-lines';

vi.mock('@/features/stock-events/api/physical-inventory-api', () => ({
  fetchPhysicalInventoryDraft: vi.fn(async () => draft),
  fetchExistingInventoryLotCodes: vi.fn(),
  createPhysicalInventoryLot: vi.fn(),
  savePhysicalInventory: vi.fn(),
  submitPhysicalInventory: vi.fn(),
}));
vi.mock('@/features/stock-events/lib/physical-inventory-local', async (original) => ({
  ...(await original<typeof import('@/features/stock-events/lib/physical-inventory-local')>()),
  readInventoryLocal: vi.fn(),
  reconcileInventoryCopies: vi.fn(),
}));
vi.mock('@/hooks/use-print-report', () => ({ usePrintReport: () => ({ print: vi.fn() }) }));
const draft = { id: 'd', facilityId: 'f', programId: 'p', lineItems: [] };
const stock = {
  orderable: {
    id: 'product',
    productCode: 'P',
    fullProductName: 'Product',
    description: null,
    netContent: 1,
  },
  lot: null,
  stockOnHand: 0,
  stockCardId: 'card',
  active: true,
};
const line = {
  ...buildInventoryLines([stock], [])[0],
  key: 'new',
  justAdded: true,
  isAdded: true,
  quantity: quantityValue('0', 1),
  newLot: { clientId: 'new', lotCode: 'EXISTING', tradeItemId: 'trade', expirationDate: null },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchExistingInventoryLotCodes).mockResolvedValue(['EXISTING']);
  vi.mocked(createPhysicalInventoryLot).mockResolvedValue({
    id: 'created',
    lotCode: 'EXISTING',
    expirationDate: null,
  });
  useLoginData
    .getState()
    .setLoginData({ referenceDataUserId: 'user', username: 'user', accessToken: 'token' });
});
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(eligibleInventoryProductsOptions(draft).queryKey, [stock]);
  render(
    <QueryClientProvider client={client}>
      <WorkspaceSlots>
        <InventoryActions
          draft={draft}
          baseline={[]}
          right="STOCK_INVENTORIES_EDIT"
          getLines={() => [line]}
          displayed={[line]}
          includeInactive={false}
          userId="user"
          username="user"
          showInDoses
          disabled={false}
          flush={async () => true}
          clearLocal={async () => {}}
          writeLocal={async () => true}
          onBusy={vi.fn()}
          onLots={vi.fn()}
          onSaved={vi.fn()}
          onDialogChange={vi.fn()}
          onInvalid={vi.fn()}
          onDeleted={vi.fn()}
          onSubmitted={vi.fn()}
        />
      </WorkspaceSlots>
    </QueryClientProvider>,
  );
}

it.each(['save', 'submit'] as const)(
  'warns before %s creates a typed lot, and allows cancellation',
  async (action) => {
    setup();
    const user = userEvent.setup();
    expect(fetchExistingInventoryLotCodes).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole('button', {
        name: action === 'save' ? 'physical-inventory.save' : 'stock-events.submit',
      }),
    );
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: action === 'save' ? 'physical-inventory.save' : 'stock-events.confirm',
      }),
    );
    const warning = await screen.findByRole('alertdialog');
    expect(warning).toHaveTextContent('selv.physical-inventory.existing-lots');
    expect(fetchExistingInventoryLotCodes).toHaveBeenCalledWith(['EXISTING']);
    expect(createPhysicalInventoryLot).not.toHaveBeenCalled();
    await user.click(within(warning).getByRole('button', { name: 'stock-events.cancel' }));
    expect(savePhysicalInventory).not.toHaveBeenCalled();
    expect(submitPhysicalInventory).not.toHaveBeenCalled();
  },
);

it('keeps creating a new lot on explicit Save after approval, without assigning a matched lot id', async () => {
  setup();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'physical-inventory.save' }));
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'physical-inventory.save' }),
  );
  await user.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {
      name: 'physical-inventory.continue',
    }),
  );
  await waitFor(() => expect(savePhysicalInventory).toHaveBeenCalled());
  expect(createPhysicalInventoryLot).toHaveBeenCalledWith({
    lotCode: 'EXISTING',
    expirationDate: null,
    tradeItemId: 'trade',
    active: true,
  });
  expect(savePhysicalInventory).toHaveBeenCalledWith(
    expect.objectContaining({
      lineItems: [expect.objectContaining({ lotId: 'created' })],
    }),
  );
});
