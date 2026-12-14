import type { PhysicalInventoryHistory } from '@/features/stock-events/lib/physical-inventory-types';

export function inventoryHistoryRows(history: readonly PhysicalInventoryHistory[]) {
  const sorted = history
    .filter((inventory) => !inventory.isStarter)
    .toSorted((a, b) => {
      if (a.isDraft !== b.isDraft) return a.isDraft ? -1 : 1;
      return (b.occurredDate ?? '').localeCompare(a.occurredDate ?? '');
    });
  return sorted[0]?.isDraft ? sorted : [null, ...sorted];
}
