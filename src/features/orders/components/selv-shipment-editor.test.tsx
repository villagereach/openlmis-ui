import { QueryClient } from '@tanstack/react-query';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  confirmShipment,
  fetchOrder,
  fetchShipmentSummaries,
  findShipmentDraft,
  saveShipmentDraft,
} from '@/features/orders/api/api';
import {
  orderOptions,
  shipmentDraftOptions,
  shipmentLotsOptions,
  shipmentProductsOptions,
  shipmentSavedProductsOptions,
  shipmentSummariesOptions,
  shipmentVvmOptions,
} from '@/features/orders/api/queries';
import { ShipmentScreen } from '@/features/orders/components/shipment-editor';
import { shipmentStockFilter } from '@/features/orders/lib/shipment-entry';
import { deploymentTimeZoneOptions } from '@/features/reference-data/api/queries';
import type { QuantityUnit } from '@/lib/quantity';
import { creatingOrder, orderProduct } from '@/test-utils/order-fixtures';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/features/orders/api/api', async (original) => ({
  ...(await original<typeof import('@/features/orders/api/api')>()),
  confirmShipment: vi.fn(),
  fetchOrder: vi.fn(),
  fetchShipmentSummaries: vi.fn(),
  findShipmentDraft: vi.fn(),
  saveShipmentDraft: vi.fn(),
}));
vi.mock('@/hooks/use-quantity-unit', () => ({
  useQuantityUnit: () => {
    const [unit, setUnit] = useState<QuantityUnit>('DOSES');
    return { unit, setUnit, canSwitch: true };
  },
}));
vi.mock('@/hooks/use-print-report', () => ({
  usePrintReport: () => ({ isPending: false, print: vi.fn() }),
}));
beforeEach(() => vi.clearAllMocks());
function setup(fill = 0) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  const product = { ...orderProduct, netContent: 10, packRoundingThreshold: 5, roundToZero: true };
  const order = {
    ...creatingOrder(),
    status: 'FULFILLING',
    orderLineItems: [{ orderable: product, orderedQuantity: 5 }],
  };
  const summaries = [
    {
      orderable: { id: product.id },
      stockOnHand: 100,
      canFulfillForMe: [
        {
          orderable: { id: product.id },
          stockCard: { id: 'card' },
          stockOnHand: 100,
          active: true,
        },
      ],
    },
  ];
  const record = {
    id: 'draft',
    order: { id: order.id },
    lineItems: [
      {
        id: 'line',
        orderable: { id: product.id, versionNumber: 2 },
        lot: null,
        quantityShipped: fill,
      },
    ],
  };
  vi.mocked(fetchOrder).mockResolvedValue(order);
  vi.mocked(fetchShipmentSummaries).mockResolvedValue(summaries);
  vi.mocked(findShipmentDraft).mockResolvedValue(record);
  vi.mocked(saveShipmentDraft).mockImplementation(async (body) => ({
    ...record,
    lineItems: body.lineItems,
  }));
  vi.mocked(confirmShipment).mockRejectedValue({
    isAxiosError: true,
    response: { status: 400, data: { message: 'Truck details rejected by server' } },
  });
  client.setQueryData(orderOptions(order.id).queryKey, order);
  client.setQueryData(deploymentTimeZoneOptions().queryKey, { zone: 'UTC', read: true });
  client.setQueryData(shipmentDraftOptions(order.id).queryKey, record);
  client.setQueryData(shipmentSummariesOptions(shipmentStockFilter(order)).queryKey, summaries);
  client.setQueryData(shipmentProductsOptions(summaries).queryKey, [product]);
  client.setQueryData(shipmentSavedProductsOptions(record.lineItems).queryKey, [product]);
  client.setQueryData(shipmentLotsOptions(summaries).queryKey, []);
  client.setQueryData(shipmentVvmOptions(summaries, [product]).queryKey, {});
  renderPage(
    <ShipmentScreen
      orderId={order.id}
      cceStatus="Unknown"
      access={{ canEdit: true, canCancel: false, canPrint: false }}
      inventory={{ history: [], pending: false, error: null, retry: vi.fn() }}
      onReturn={vi.fn()}
    />,
    { queryClient: client },
  );
}
it('saves zeroes but refuses all-zero confirmation with a dialog', async () => {
  setup();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'orders.shipment.save' }));
  await waitFor(() => expect(saveShipmentDraft).toHaveBeenCalledOnce());
  expect(vi.mocked(saveShipmentDraft).mock.calls[0][0].lineItems[0].quantityShipped).toBe(0);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'orders.shipment.confirm' })).toBeEnabled(),
  );
  await user.click(screen.getByRole('button', { name: 'orders.shipment.confirm' }));
  expect(await screen.findByRole('alertdialog')).toHaveTextContent('selv.shipment.all-zero');
  expect(confirmShipment).not.toHaveBeenCalled();
});
it('keeps dose text through save, switches using canonical packs and confirms packs with server failure text', async () => {
  setup(1);
  const user = userEvent.setup();
  const input = await screen.findByRole('textbox');
  expect(input).toHaveValue('10');
  fireEvent.change(input, { target: { value: '16' } });
  await user.click(screen.getByRole('button', { name: 'orders.shipment.save' }));
  await waitFor(() => expect(saveShipmentDraft).toHaveBeenCalledOnce());
  expect(vi.mocked(saveShipmentDraft).mock.calls[0][0].lineItems[0].quantityShipped).toBe(2);
  expect(input).toHaveValue('16');
  await waitFor(() =>
    expect(screen.getByRole('radio', { name: 'quantity-unit.packs' })).toBeEnabled(),
  );
  await user.click(screen.getByRole('radio', { name: 'quantity-unit.packs' }));
  expect(input).toHaveValue('2');
  await user.click(screen.getByRole('radio', { name: 'quantity-unit.doses' }));
  expect(input).toHaveValue('20');
  fireEvent.change(input, { target: { value: '15' } });
  await user.click(screen.getByRole('button', { name: 'orders.shipment.confirm' }));
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'orders.shipment.confirm' }));
  await waitFor(() => expect(confirmShipment).toHaveBeenCalledOnce());
  expect(vi.mocked(confirmShipment).mock.calls[0][0]).toMatchObject({
    shipmentDate: expect.any(String),
    lineItems: [{ quantityShipped: 1 }],
  });
  expect(await screen.findByRole('alertdialog')).toHaveTextContent(
    'Truck details rejected by server',
  );
});
