import { useTranslation } from 'react-i18next';
import {
  FormDialog,
  FormDialogCancel,
  FormDialogDescription,
  FormDialogFooter,
  FormDialogForm,
  FormDialogHeader,
  FormDialogSubmit,
  FormDialogTitle,
} from '@/components/form-dialog/form-dialog';

export function InventoryDeactivateDialog({
  open = true,
  onOpenChangeComplete,
  pending,
  online,
  onClose,
  onConfirm,
}: {
  open?: boolean;
  onOpenChangeComplete?: (open: boolean) => void;
  pending: boolean;
  online: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  return (
    <FormDialog
      open={open}
      onOpenChangeComplete={onOpenChangeComplete}
      closeButton={!pending}
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <FormDialogForm
        onSubmit={() => {
          if (!pending && online) onConfirm();
        }}
      >
        <FormDialogHeader>
          <FormDialogTitle>{t('selv.physical-inventory.deactivate-selected')}</FormDialogTitle>
          <FormDialogDescription>
            {t('selv.physical-inventory.deactivate-confirm')}
          </FormDialogDescription>
        </FormDialogHeader>
        <FormDialogFooter>
          <FormDialogCancel disabled={pending}>{t('stock-events.cancel')}</FormDialogCancel>
          <FormDialogSubmit pending={pending} disabled={!online}>
            {t('selv.physical-inventory.deactivate-selected')}
          </FormDialogSubmit>
        </FormDialogFooter>
      </FormDialogForm>
    </FormDialog>
  );
}
