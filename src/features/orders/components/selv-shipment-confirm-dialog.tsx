import { revalidateLogic } from '@tanstack/react-form';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { LoadError } from '@/components/app-shell/load-error';
import { toDateValue } from '@/components/form/date-value';
import { useAppForm } from '@/components/form/form';
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogDescription,
  FormDialogFooter,
  FormDialogForm,
  FormDialogHeader,
  FormDialogSubmit,
  FormDialogTitle,
} from '@/components/form-dialog/form-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { FieldGroup } from '@/components/ui/field';
import {
  emptyShipmentTransport,
  SHIPMENT_MINIMUM_DATE,
  type ShipmentConfirmation,
  type ShipmentInventory,
  shipmentConfirmationSchema,
  shipmentMinimumDate,
  shipmentTransportFields,
} from '@/features/orders/lib/selv-shipment';
import { useOpening } from '@/hooks/use-opening';

export function SelvShipmentConfirmDialog({
  pending,
  inventory,
  onClose,
  onConfirm,
}: {
  pending: boolean;
  inventory: ShipmentInventory;
  onClose: () => void;
  onConfirm: (value: ShipmentConfirmation) => void;
}) {
  const { t } = useTranslation();
  const opening = useOpening();
  const history = useQuery({
    ...inventory,
    queryKey: [...inventory.queryKey, 'confirmation', opening],
    retry: false,
  });
  const today = toDateValue(new Date());
  const forbidden = isAxiosError(history.error) && history.error.response?.status === 403;
  const minimum = shipmentMinimumDate(forbidden ? [] : (history.data ?? []));
  const error = history.error && !forbidden ? history.error : null;
  const blocked = pending || history.isPending || history.isFetching || !!error;
  const form = useAppForm({
    defaultValues: { shipmentDate: today, ...emptyShipmentTransport },
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: shipmentConfirmationSchema(minimum, today) },
    onSubmit: ({ value }) => {
      if (!blocked) onConfirm(value);
    },
  });
  return (
    <FormDialog
      open
      closeButton={!pending}
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <FormDialogForm
        onSubmit={() => {
          if (!blocked) void form.handleSubmit();
        }}
      >
        <FormDialogHeader>
          <FormDialogTitle>{t('orders.shipment.confirm')}</FormDialogTitle>
          <FormDialogDescription>{t('orders.shipment.confirm-description')}</FormDialogDescription>
        </FormDialogHeader>
        <FormDialogBody>
          {error ? (
            <LoadError
              error={error}
              reset={() => {
                void history.refetch();
              }}
              title={t('selv.shipment.history-error')}
              description={t('error.description')}
            />
          ) : !(history.isPending || history.isFetching) && minimum === SHIPMENT_MINIMUM_DATE ? (
            <Alert variant="warning">
              <AlertDescription>{t('selv.shipment.no-inventory')}</AlertDescription>
            </Alert>
          ) : null}
          <FieldGroup>
            <form.AppField name="shipmentDate">
              {(field) => (
                <field.DateField
                  label={t('selv.shipment.date')}
                  earliest={minimum}
                  latest={today}
                  required
                  disabled={blocked}
                />
              )}
            </form.AppField>
            {shipmentTransportFields.map((name) => (
              <form.AppField
                key={name}
                name={name}
                listeners={{
                  onChange: ({ value, fieldApi }) => {
                    if (name === 'truckRegistration' && value !== value.toUpperCase())
                      fieldApi.handleChange(value.toUpperCase());
                  },
                }}
              >
                {(field) =>
                  name === 'volumesCount' || name === 'icePacksCount' ? (
                    <field.NumberField label={t(`selv.shipment.${name}`)} disabled={blocked} />
                  ) : (
                    <field.TextField
                      label={t(`selv.shipment.${name}`)}
                      maxLength={255}
                      dir={name === 'truckRegistration' ? 'ltr' : 'auto'}
                      disabled={blocked}
                    />
                  )
                }
              </form.AppField>
            ))}
          </FieldGroup>
        </FormDialogBody>
        <FormDialogFooter>
          <FormDialogCancel disabled={pending}>{t('dialog.cancel')}</FormDialogCancel>
          <FormDialogSubmit pending={pending} disabled={blocked}>
            {t('orders.shipment.confirm')}
          </FormDialogSubmit>
        </FormDialogFooter>
      </FormDialogForm>
    </FormDialog>
  );
}
