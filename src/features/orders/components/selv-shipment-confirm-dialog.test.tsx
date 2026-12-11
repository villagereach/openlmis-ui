import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { toDateValue } from '@/components/form/date-value';
import { SelvShipmentConfirmDialog } from '@/features/orders/components/selv-shipment-confirm-dialog';
import { renderPage } from '@/test-utils/render-page';

it('uppercases the truck as typed, blocks invalid details and submits the date with strings', async () => {
  const confirm = vi.fn();
  const user = userEvent.setup();
  renderPage(
    <SelvShipmentConfirmDialog
      pending={false}
      inventory={{ queryKey: ['history'], queryFn: async () => [] }}
      onClose={vi.fn()}
      onConfirm={confirm}
    />,
  );
  const dialog = await screen.findByRole('dialog');
  expect(await within(dialog).findByText('selv.shipment.no-inventory')).toBeVisible();
  const truck = within(dialog).getByRole('textbox', { name: 'selv.shipment.truckRegistration' });
  await user.type(truck, 'aaa123x');
  expect(truck).toHaveValue('AAA123X');
  await user.click(within(dialog).getByRole('button', { name: 'orders.shipment.confirm' }));
  expect(confirm).not.toHaveBeenCalled();
  expect(await within(dialog).findByText('selv.shipment.truck-invalid')).toBeVisible();
  await user.type(truck, 'x');
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'selv.shipment.volumesCount' }), {
    target: { value: '٠' },
  });
  await user.click(within(dialog).getByRole('button', { name: 'orders.shipment.confirm' }));
  await waitFor(() =>
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        shipmentDate: toDateValue(new Date()),
        truckRegistration: 'AAA123XX',
        volumesCount: '٠',
      }),
    ),
  );
});
it('blocks confirmation on history failure and offers a retry', async () => {
  const retry = vi.fn().mockRejectedValue(new Error('network'));
  renderPage(
    <SelvShipmentConfirmDialog
      pending={false}
      inventory={{ queryKey: ['history'], queryFn: retry }}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );
  expect(await screen.findByText('selv.shipment.history-error')).toBeVisible();
  expect(screen.getByRole('button', { name: 'orders.shipment.confirm' })).toBeDisabled();
  expect(retry).toHaveBeenCalledOnce();
  await userEvent.setup().click(screen.getByRole('button', { name: 'Try Again' }));
  expect(retry).toHaveBeenCalledTimes(2);
});
it('treats a forbidden inventory history as no count and still permits confirmation', async () => {
  renderPage(
    <SelvShipmentConfirmDialog
      pending={false}
      inventory={{
        queryKey: ['history'],
        queryFn: async () => {
          throw { isAxiosError: true, response: { status: 403 } };
        },
      }}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );
  expect(await screen.findByText('selv.shipment.no-inventory')).toBeVisible();
  expect(screen.getByRole('button', { name: 'orders.shipment.confirm' })).toBeEnabled();
});

it('waits for a fresh inventory history on every confirmation opening', async () => {
  let finish: (value: []) => void = () => {};
  const read = vi.fn(
    () =>
      new Promise<[]>((resolve) => {
        finish = resolve;
      }),
  );
  function Opening() {
    const [open, setOpen] = useState(true);
    return open ? (
      <SelvShipmentConfirmDialog
        pending={false}
        inventory={{ queryKey: ['history'], queryFn: read }}
        onClose={() => setOpen(false)}
        onConfirm={vi.fn()}
      />
    ) : (
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
    );
  }
  renderPage(<Opening />);
  const user = userEvent.setup();
  await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
  expect(screen.getByRole('button', { name: 'orders.shipment.confirm' })).toBeDisabled();
  finish([]);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'orders.shipment.confirm' })).toBeEnabled(),
  );
  await user.click(screen.getByRole('button', { name: 'dialog.cancel' }));
  await user.click(await screen.findByRole('button', { name: 'Open' }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(screen.getByRole('button', { name: 'orders.shipment.confirm' })).toBeDisabled();
  finish([]);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'orders.shipment.confirm' })).toBeEnabled(),
  );
});
