import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { useSelvInventorySelection } from '@/features/stock-events/components/use-selv-inventory-selection';
import type { InventoryLine } from '@/features/stock-events/lib/physical-inventory-types';

const line = (key: string, name: string) =>
  ({
    key,
    orderable: { id: key, fullProductName: name },
    stockCardId: `card-${key}`,
    active: true,
    stockOnHand: 0,
    justAdded: false,
  }) as unknown as InventoryLine;

it('keeps a line ticked on another page in the selection', async () => {
  const a = line('a', 'Alpha');
  const b = line('b', 'Beta');
  const { result, rerender } = renderHook(
    ({ page }) => useSelvInventorySelection([a, b], page, false),
    { initialProps: { page: [a] } },
  );
  const { unmount } = render(<>{result.current.gridSelection.cell(a)}</>);
  await userEvent.setup().click(screen.getByRole('checkbox'));
  unmount();
  rerender({ page: [b] });
  expect(result.current.selected.map(({ key }) => key)).toEqual(['a']);
});
