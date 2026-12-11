import { revalidateLogic } from '@tanstack/react-form';
import { SearchIcon } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { useAppForm } from '@/components/form/form';
import {
  SelectorFrame,
  SelectorSkeletonField,
} from '@/components/pickers/facility-program-selector/facility-program-selector';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { recordLabel } from '@/lib/facility-program-selection';

const schema = z.object({
  facility: z.string().nullable().refine(Boolean, 'facility-program.facility-required'),
});

export function FacilitySearchPicker({
  options,
  label,
  placeholder,
  clearLabel,
  emptyMessage,
  applied,
  onDraftChange,
  onSearch,
  optional = false,
}: {
  options: { id: string; name: string | null; code: string }[];
  label: string;
  placeholder: string;
  clearLabel: string;
  emptyMessage: string;
  applied?: string;
  optional?: boolean;
  onDraftChange: (facility: string | null) => void;
  onSearch: (facility: string) => void;
}) {
  const { t } = useTranslation();
  const formRef = useRef<HTMLFormElement>(null);
  const start = options.some(({ id }) => id === applied)
    ? applied
    : !optional && !applied && options.length === 1
      ? options[0]?.id
      : '';
  const items = useMemo(
    () =>
      options.map((facility) => ({
        value: facility.id,
        label: recordLabel(facility),
        description: facility.code,
      })),
    [options],
  );
  const form = useAppForm({
    defaultValues: { facility: (start ?? '') as string | null },
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: optional ? z.object({ facility: z.string().nullable() }) : schema },
    listeners: { onChange: ({ formApi }) => onDraftChange(formApi.state.values.facility) },
    onSubmit: ({ value, formApi }) => {
      if (!optional && !value.facility) return;
      onSearch(value.facility ?? '');
      formApi.reset(value);
    },
    onSubmitInvalid: () =>
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      ),
  });
  const previousApplied = useRef(applied);
  useEffect(() => {
    if (previousApplied.current !== applied || (!optional && !form.state.values.facility)) {
      form.reset({ facility: start ?? '' });
    }
    previousApplied.current = applied;
  }, [form, start, applied, optional]);
  return (
    <form
      noValidate
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <SelectorFrame
        search={
          <Button disabled={!optional && options.length === 0} size="lg" type="submit">
            <SearchIcon data-icon="inline-start" />
            {t('facility-program.search')}
          </Button>
        }
      >
        <form.AppField name="facility">
          {(field) => (
            <field.ComboboxField
              clearLabel={clearLabel}
              emptyMessage={emptyMessage}
              items={items}
              label={label}
              virtualized
              placeholder={placeholder}
              required={!optional}
              size="lg"
            />
          )}
        </form.AppField>
      </SelectorFrame>
    </form>
  );
}

export function FacilitySearchPickerSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy>
      <SelectorFrame
        search={
          <div className="h-9 w-full @3xl/main:w-24">
            <Skeleton fill />
          </div>
        }
      >
        <SelectorSkeletonField label={label} />
      </SelectorFrame>
    </div>
  );
}
