import { revalidateLogic } from '@tanstack/react-form';
import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ErrorAlert } from '@/components/display/dialog-parts';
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
import { useDialogTarget } from '@/components/form-dialog/use-dialog-target';
import { createExchangeRate } from '@/features/exchange-rates/api/api';
import { rateFormSchema } from '@/features/exchange-rates/lib/rate-form';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText, serverMessage } from '@/lib/api-error';
import { toDecimal } from '@/lib/decimal';
import { queryKeys } from '@/lib/key-factory';
import { reportApiError } from '@/lib/report-error';

const saveKey = [...queryKeys.exchangeRates.all, 'save'];
export function ExchangeRateFormDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { shown, close, dialogProps } = useDialogTarget(open || undefined, onClose);
  const saving = useIsMutating({ mutationKey: saveKey }) > 0;
  return <FormDialog {...dialogProps(saving)}>{shown && <RateForm onDone={close} />}</FormDialog>;
}
function RateForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const save = useSessionMutation({
    mutationKey: saveKey,
    mutationFn: (rate: string) => createExchangeRate(toDecimal(rate) ?? 0),
    onError: reportApiError,
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: queryKeys.exchangeRates.all });
      toast.success(t('exchange-rates.saved'), {
        description: t('exchange-rates.saved-description'),
      });
    },
  });
  const form = useAppForm({
    defaultValues: { rate: '' },
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: rateFormSchema },
    onSubmit: ({ value }) =>
      save.mutateAsync(value.rate, { onSuccess: onDone }).catch(() => undefined),
  });
  return (
    <FormDialogForm onSubmit={form.handleSubmit}>
      <FormDialogHeader>
        <FormDialogTitle>{t('exchange-rates.new')}</FormDialogTitle>
        <FormDialogDescription>{t('exchange-rates.form-description')}</FormDialogDescription>
      </FormDialogHeader>
      <FormDialogBody>
        {save.isError && (
          <ErrorAlert
            title={t('error.title')}
            description={apiErrorText(
              save.error,
              () => serverMessage(save.error) ?? t('error.description'),
              t,
              { write: true },
            )}
          />
        )}
        <form.AppField name="rate">
          {(field) => (
            <field.TextField
              label={t('exchange-rates.rate')}
              required
              inputMode="decimal"
              disabled={save.isPending}
            />
          )}
        </form.AppField>
      </FormDialogBody>
      <FormDialogFooter>
        <FormDialogCancel disabled={save.isPending}>{t('dialog.cancel')}</FormDialogCancel>
        <FormDialogSubmit pending={save.isPending}>{t('selv-admin.save')}</FormDialogSubmit>
      </FormDialogFooter>
    </FormDialogForm>
  );
}
