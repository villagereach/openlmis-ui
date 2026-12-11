import { revalidateLogic } from '@tanstack/react-form';
import { isAxiosError } from 'axios';
import type { ParseKeys } from 'i18next';
import { useEffect } from 'react';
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
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  emptyShipmentTransport,
  type ShipmentConfirmation,
  type ShipmentInventory,
  shipmentConfirmationSchema,
  shipmentMinimumDate,
  shipmentTransportFields,
} from '@/features/orders/lib/selv-shipment';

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
  const refresh = inventory.retry;
  useEffect(() => {
    refresh();
  }, [refresh]);
  const today = toDateValue(new Date());
  const forbidden = isAxiosError(inventory.error) && inventory.error.response?.status === 403;
  const minimum = shipmentMinimumDate(forbidden ? [] : (inventory.history ?? []));
  const error = inventory.error && !forbidden ? inventory.error : null;
  const blocked = pending || inventory.pending || !!error;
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
              reset={inventory.retry}
              title={t('selv.shipment.history-error')}
              description={t('error.description')}
            />
          ) : !inventory.pending && minimum === '1900-02-01' ? (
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
              <form.AppField key={name} name={name}>
                {(field) => {
                  const count = name === 'volumesCount' || name === 'icePacksCount';
                  const errors = field.state.meta.errors.flatMap((issue) =>
                    typeof issue === 'object' && issue ? [t(issue.message as ParseKeys)] : [],
                  );
                  return (
                    <Field data-invalid={errors.length > 0}>
                      <FieldLabel htmlFor={name}>{t(`selv.shipment.${name}`)}</FieldLabel>
                      <Input
                        id={name}
                        name={name}
                        dir={count || name === 'truckRegistration' ? 'ltr' : 'auto'}
                        inputMode={count ? 'numeric' : undefined}
                        maxLength={count ? 9 : 255}
                        value={field.state.value}
                        disabled={blocked}
                        aria-invalid={errors.length > 0}
                        aria-describedby={errors.length ? `${name}-error` : undefined}
                        onBlur={field.handleBlur}
                        onChange={(event) =>
                          field.handleChange(
                            name === 'truckRegistration'
                              ? event.target.value.toUpperCase()
                              : event.target.value,
                          )
                        }
                      />
                      {errors.length > 0 && (
                        <FieldError id={`${name}-error`}>{errors.join(' ')}</FieldError>
                      )}
                    </Field>
                  );
                }}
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
