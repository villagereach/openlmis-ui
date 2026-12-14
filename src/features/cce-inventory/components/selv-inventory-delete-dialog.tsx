import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { SelvDeleteDialog } from '@/components/shared/selv-delete-dialog';
import { deleteInventoryItem } from '@/features/cce-inventory/api/api';
import { queryKeys } from '@/lib/key-factory';

export function SelvInventoryDeleteDialog({
  target,
  canEdit,
  onClose,
  focusAfterDelete,
}: {
  target: string | undefined;
  canEdit: boolean;
  onClose: () => void;
  focusAfterDelete: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  if (!canEdit) return null;
  return (
    <SelvDeleteDialog
      target={target}
      title={t('cce-inventory.delete-title')}
      description={t('cce-inventory.delete-description')}
      onClose={onClose}
      queryKey={queryKeys.inventoryItems.all}
      focusAfterDelete={() => focusAfterDelete.current}
      remove={(id) => deleteInventoryItem(id)}
    />
  );
}
