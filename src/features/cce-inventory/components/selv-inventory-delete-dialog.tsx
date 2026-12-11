import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { SelvDeleteDialog } from '@/components/shared/selv-delete-dialog';
import { deleteInventoryItem, fetchInventoryItem } from '@/features/cce-inventory/api/api';
import type { CompleteSelection } from '@/lib/facility-program-selection';
import { queryKeys } from '@/lib/key-factory';

export function SelvInventoryDeleteDialog({
  target,
  selection,
  canEdit,
  onClose,
  focusAfterDelete,
}: {
  target: string | undefined;
  selection: CompleteSelection;
  canEdit: boolean;
  onClose: () => void;
  focusAfterDelete: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  if (!canEdit) return null;
  return (
    <SelvDeleteDialog
      errorToast
      target={target}
      title={t('cce-inventory.delete-title')}
      description={t('cce-inventory.delete-description')}
      onClose={onClose}
      queryKey={queryKeys.inventoryItems.all}
      focusAfterDelete={() => focusAfterDelete.current}
      remove={async (id) => {
        const item = await fetchInventoryItem(id);
        if (item.facility.id !== selection.facilityId || item.program.id !== selection.programId)
          throw new Error(t('no-access.description'));
        await deleteInventoryItem(id);
      }}
    />
  );
}
