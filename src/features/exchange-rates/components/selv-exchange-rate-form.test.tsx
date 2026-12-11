import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { createExchangeRate } from '@/features/exchange-rates/api/api';
import { ExchangeRateFormDialog } from '@/features/exchange-rates/components/exchange-rate-form';
import { httpError } from '@/test-utils/http-error';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/features/exchange-rates/api/api', () => ({ createExchangeRate: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));
beforeEach(() => vi.resetAllMocks());
it('validates before posting and closes after success', async () => {
  const onClose = vi.fn();
  renderPage(<ExchangeRateFormDialog open onClose={onClose} />);
  const user = userEvent.setup();
  const input = await screen.findByRole('textbox', { name: /exchange-rates.rate/ });
  await user.type(input, '0');
  await user.click(screen.getByRole('button', { name: 'selv-admin.save' }));
  expect(await screen.findByText('exchange-rates.invalid')).toBeVisible();
  expect(createExchangeRate).not.toHaveBeenCalled();
  await user.clear(input);
  await user.type(input, '64.25');
  await user.click(screen.getByRole('button', { name: 'selv-admin.save' }));
  await waitFor(() => expect(createExchangeRate).toHaveBeenCalledWith(64.25));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
});
it('shows the server refusal and retains the entered value', async () => {
  vi.mocked(createExchangeRate).mockRejectedValue(httpError(400, { message: 'Rate rejected' }));
  const onClose = vi.fn();
  renderPage(<ExchangeRateFormDialog open onClose={onClose} />);
  const user = userEvent.setup();
  const input = await screen.findByRole('textbox', { name: /exchange-rates.rate/ });
  await user.type(input, '64.25');
  await user.click(screen.getByRole('button', { name: 'selv-admin.save' }));
  expect(await screen.findByText('Rate rejected')).toBeVisible();
  expect(input).toHaveValue('64.25');
  expect(onClose).not.toHaveBeenCalled();
});
