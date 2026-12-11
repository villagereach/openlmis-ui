import { revalidateLogic } from '@tanstack/react-form';
import { useQueryClient } from '@tanstack/react-query';
import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import { ErrorAlert } from '@/components/display/dialog-parts';
import { useAppForm } from '@/components/form/form';
import {
  FormDialogBody,
  FormDialogCancel,
  FormDialogDescription,
  FormDialogFooter,
  FormDialogForm,
  FormDialogHeader,
  FormDialogSubmit,
  FormDialogTitle,
} from '@/components/form-dialog/form-dialog';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText } from '@/lib/api-error';
import { queryKeys } from '@/lib/key-factory';
import { reportApiError } from '@/lib/report-error';

export type DhisValues = Record<string, string | null>;
export type DhisField = {
  name: string;
  label: ParseKeys;
  type?: 'text' | 'password' | 'select' | 'combo' | 'display';
  required?: boolean;
  disabled?: boolean;
  description?: ParseKeys;
  maxLength?: number;
  items?: { value: string; label: string }[];
  clear?: string[];
  display?: string;
};
export const dhisSaveKey = [...queryKeys.dhis2.all, 'save'];
export function DhisForm({
  title,
  defaults,
  fields,
  validate,
  submit,
  onDone,
  sync = false,
  dependsOn = [],
}: {
  title: ParseKeys;
  defaults: DhisValues;
  fields: (values: DhisValues) => DhisField[];
  validate?: (values: DhisValues) => Record<string, string | undefined>;
  submit: (values: DhisValues) => Promise<void>;
  onDone: () => void;
  sync?: boolean;
  dependsOn?: string[];
}) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const save = useSessionMutation({
    mutationKey: dhisSaveKey,
    mutationFn: submit,
    onError: reportApiError,
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: queryKeys.dhis2.all });
      toast.success(t(sync ? 'dhis2.synced' : 'dhis2.saved'), {
        description: t(sync ? 'dhis2.synced-description' : 'dhis2.saved-description'),
      });
    },
  });
  const schema = z.record(z.string(), z.string().nullable()).superRefine((values, ctx) => {
    for (const field of fields(values)) {
      if (field.required && !values[field.name]?.trim())
        ctx.addIssue({ code: 'custom', path: [field.name], message: 'selv-admin.required' });
      if (
        (field.type === 'select' || field.type === 'combo') &&
        values[field.name] &&
        !field.items?.some((item) => item.value === values[field.name])
      )
        ctx.addIssue({ code: 'custom', path: [field.name], message: 'selv-admin.required' });
    }
    for (const [name, message] of Object.entries(validate?.(values) ?? {}))
      if (message) ctx.addIssue({ code: 'custom', path: [name], message });
  });
  const form = useAppForm({
    defaultValues: defaults,
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: schema },
    onSubmit: ({ value }) => save.mutateAsync(value, { onSuccess: onDone }).catch(() => undefined),
  });
  const saveError = save.isError
    ? apiErrorText(save.error, 'error.description', t, { write: true })
    : null;
  return (
    <FormDialogForm onSubmit={form.handleSubmit}>
      <FormDialogHeader>
        <FormDialogTitle>{t(title)}</FormDialogTitle>
        <FormDialogDescription>{t('dhis2.form-description')}</FormDialogDescription>
      </FormDialogHeader>
      <FormDialogBody>
        {saveError !== null && <ErrorAlert title={t('error.title')} description={saveError} />}
        <FieldGroup>
          <form.Subscribe
            selector={(state) => JSON.stringify(dependsOn.map((name) => state.values[name]))}
          >
            {() =>
              fields(form.state.values).map((definition) => (
                <form.AppField
                  key={definition.name}
                  name={definition.name}
                  listeners={{
                    onChange: () => {
                      for (const key of definition.clear ?? []) form.setFieldValue(key, '');
                    },
                  }}
                >
                  {(field) => {
                    const shared = {
                      label: t(definition.label),
                      required: definition.required,
                      disabled: save.isPending || definition.disabled,
                      description: definition.description ? t(definition.description) : undefined,
                    };
                    if (definition.type === 'password')
                      return (
                        <field.PasswordField
                          {...shared}
                          autoComplete="new-password"
                          showLabel={t('login.show-password')}
                          hideLabel={t('login.hide-password')}
                        />
                      );
                    if (definition.type === 'select')
                      return (
                        <field.SelectField
                          {...shared}
                          items={definition.items ?? []}
                          placeholder={t('dhis2.select')}
                        />
                      );
                    if (definition.type === 'combo')
                      return (
                        <field.ComboboxField
                          {...shared}
                          items={definition.items ?? []}
                          emptyMessage={t('dhis2.no-options')}
                          clearLabel={t('dhis2.clear')}
                          placeholder={t('dhis2.select')}
                          virtualized
                        />
                      );
                    if (definition.type === 'display')
                      return (
                        <Field>
                          <FieldLabel htmlFor={definition.name}>{t(definition.label)}</FieldLabel>
                          <Input
                            id={definition.name}
                            value={definition.display ?? ''}
                            readOnly
                            disabled
                          />
                        </Field>
                      );
                    return (
                      <field.TextField
                        {...shared}
                        maxLength={definition.maxLength}
                        autoComplete="off"
                      />
                    );
                  }}
                </form.AppField>
              ))
            }
          </form.Subscribe>
        </FieldGroup>
      </FormDialogBody>
      <FormDialogFooter>
        <FormDialogCancel disabled={save.isPending}>{t('dialog.cancel')}</FormDialogCancel>
        <FormDialogSubmit pending={save.isPending}>
          {t(sync ? 'dhis2.sync' : 'selv-admin.save')}
        </FormDialogSubmit>
      </FormDialogFooter>
    </FormDialogForm>
  );
}
