import {
  createColumnHelper,
  FlexRender,
  type RowSelectionState,
  useTable,
} from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { type DataTableFeatures, dataTableFeatures } from '@/components/data-table/data-table';
import { selectionColumn } from '@/components/data-table/data-table-selection';
import { productName } from '@/features/reference-data/lib/product-name';
import { inventoryLotCode } from '@/features/stock-events/lib/physical-inventory-lines';
import { canDeactivateInventoryLine } from '@/features/stock-events/lib/physical-inventory-products';
import type { InventoryLine } from '@/features/stock-events/lib/physical-inventory-types';

const helper = createColumnHelper<DataTableFeatures, InventoryLine>();
const columns = helper.columns([
  selectionColumn<InventoryLine>((line) =>
    [productName(line.orderable), inventoryLotCode(line)].filter(Boolean).join(' - '),
  ),
]);

export function useSelvInventorySelection(
  lines: InventoryLine[],
  pageLines: InventoryLine[],
  disabled: boolean,
) {
  const [rowSelection, onRowSelectionChange] = useState<RowSelectionState>({});
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data: pageLines,
    getRowId: (line) => line.key,
    manualPagination: true,
    enableRowSelection: (row) => !disabled && canDeactivateInventoryLine(row.original, true),
    state: { rowSelection },
    onRowSelectionChange,
  });
  const selected = lines.filter(
    (line) => rowSelection[line.key] && canDeactivateInventoryLine(line, true),
  );
  const cells = new Map(table.getRowModel().rows.map((row) => [row.id, row.getVisibleCells()[0]]));
  const header = table.getHeaderGroups()[0].headers[0];
  const gridSelection = useMemo(
    () => ({
      header: <FlexRender header={header} />,
      cell: (line: InventoryLine) => {
        const cell = cells.get(line.key);
        return canDeactivateInventoryLine(line, true) && cell ? <FlexRender cell={cell} /> : null;
      },
    }),
    [header, cells],
  );
  return { selected, clear: () => onRowSelectionChange({}), gridSelection };
}
