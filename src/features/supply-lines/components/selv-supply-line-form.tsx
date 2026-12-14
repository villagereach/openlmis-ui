import { revalidateLogic } from '@tanstack/react-form';
import { useIsMutating, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import {
  DialogLoadError,
  DialogNotFound,
  ErrorAlert,
  FieldSkeleton,
  LookupBoundary,
} from '@/components/display/dialog-parts';
import { useAppForm } from '@/components/form/form';
import { ComboboxField, SelectField } from '@/components/form/form-fields';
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
import { FieldGroup } from '@/components/ui/field';
import {
  minimalFacilitiesOptions,
  programsOptions,
  supervisoryNodesOptions,
} from '@/features/reference-data/api/queries';
import { fetchSupplyLine, saveSupplyLine } from '@/features/supply-lines/api/api';
import type { SupplyLine } from '@/features/supply-lines/lib/types';
import { useOpening } from '@/hooks/use-opening';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText } from '@/lib/api-error';
import { isNotFound, isRefused } from '@/lib/http';
import { queryKeys } from '@/lib/key-factory';
import { reportApiError } from '@/lib/report-error';

const saveKey = [...queryKeys.supplyLines.all, 'save'];
const schema = z.object({
  programId: z.string().min(1, 'selv-admin.required'),
  nodeId: z.string().nullable().refine(Boolean, 'selv-admin.required'),
  facilityId: z.string().nullable().refine(Boolean, 'selv-admin.required'),
  description: z.string(),
});

export function SelvSupplyLineFormDialog({
  target,
  onClose,
}: {
  target: string | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { shown, close, dialogProps } = useDialogTarget(target, onClose);
  const opening = useOpening(target);
  const saving = useIsMutating({ mutationKey: saveKey }) > 0;
  const title = t(shown === 'new' ? 'supply-lines.add' : 'supply-lines.edit');
  return (
    <FormDialog {...dialogProps(saving)}>
      {shown && (
        <QueryBoundary
          resetKey={`${shown}-${opening}`}
          pendingFallback={
            <>
              <FormDialogHeader>
                <FormDialogTitle>{title}</FormDialogTitle>
                <FormDialogDescription>{t('supply-lines.form-description')}</FormDialogDescription>
              </FormDialogHeader>
              <FormDialogBody>
                <FieldGroup>
                  <FieldSkeleton label={t('supply-lines.program')} required />
                  <FieldSkeleton label={t('supply-lines.supervisory-node')} required />
                  <FieldSkeleton label={t('supply-lines.supplying-facility')} required />
                  <FieldSkeleton label={t('supply-lines.view.description')} control="textarea" />
                </FieldGroup>
              </FormDialogBody>
              <FormDialogFooter>
                <FormDialogCancel>{t('dialog.cancel')}</FormDialogCancel>
                <FormDialogSubmit disabled>{t('selv-admin.save')}</FormDialogSubmit>
              </FormDialogFooter>
            </>
          }
          errorComponent={({ error, reset }) =>
            isNotFound(error) ? (
              <DialogNotFound
                title={title}
                description={t('supply-lines.view.not-found-description')}
              />
            ) : isRefused(error) ? (
              <>
                <FormDialogHeader>
                  <FormDialogTitle>{title}</FormDialogTitle>
                </FormDialogHeader>
                <ErrorAlert title={t('no-access.title')} description={t('no-access.description')} />
                <FormDialogFooter>
                  <FormDialogCancel>{t('dialog.close')}</FormDialogCancel>
                </FormDialogFooter>
              </>
            ) : (
              <DialogLoadError
                title={title}
                error={error}
                errorTitle={t('error.title')}
                onRetry={reset}
              />
            )
          }
        >
          {shown === 'new' ? (
            <SupplyLineForm key={opening} onDone={close} />
          ) : z.guid().safeParse(shown).success ? (
            <LoadedForm key={opening} id={shown} opening={opening} onDone={close} />
          ) : (
            <DialogNotFound
              title={title}
              description={t('supply-lines.view.not-found-description')}
            />
          )}
        </QueryBoundary>
      )}
    </FormDialog>
  );
}

function LoadedForm({ id, opening, onDone }: { id: string; opening: number; onDone: () => void }) {
  const { data } = useSuspenseQuery({
    queryKey: [...queryKeys.supplyLines.detail(id), opening],
    queryFn: () => fetchSupplyLine(id),
  });
  return <SupplyLineForm line={data} onDone={onDone} />;
}

function SupplyLineForm({ line, onDone }: { line?: SupplyLine; onDone: () => void }) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const save = useSessionMutation({
    mutationKey: saveKey,
    mutationFn: (value: z.infer<typeof schema>) =>
      saveSupplyLine(
        {
          program: { id: line?.program?.id ?? value.programId },
          supervisoryNode: { id: value.nodeId ?? '' },
          supplyingFacility: { id: value.facilityId ?? '' },
          description: value.description,
        },
        line?.id,
      ),
    onError: reportApiError,
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: queryKeys.supplyLines.all });
      toast.success(t('selv-admin.saved'), { description: t('selv-admin.saved-description') });
    },
  });
  const form = useAppForm({
    defaultValues: {
      programId: line?.program?.id ?? '',
      nodeId: (line?.supervisoryNode?.id ?? null) as string | null,
      facilityId: (line?.supplyingFacility?.id ?? null) as string | null,
      description: line?.description ?? '',
    },
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: schema },
    onSubmit: ({ value }) => save.mutateAsync(value, { onSuccess: onDone }).catch(() => undefined),
  });
  return (
    <FormDialogForm onSubmit={form.handleSubmit}>
      <FormDialogHeader>
        <FormDialogTitle>{t(line ? 'supply-lines.edit' : 'supply-lines.add')}</FormDialogTitle>
        <FormDialogDescription>{t('supply-lines.form-description')}</FormDialogDescription>
      </FormDialogHeader>
      <FormDialogBody>
        <FieldGroup>
          {save.isError && (
            <ErrorAlert
              title={t('error.title')}
              description={apiErrorText(save.error, 'error.description', t, { write: true })}
            />
          )}
          <LookupBoundary
            label={t('supply-lines.program')}
            required
            errorTitle={t('error.title')}
            errorDescription={t('error.check-connection')}
          >
            <form.AppField name="programId">
              {() => <ProgramPicker line={line} disabled={!!line || save.isPending} />}
            </form.AppField>
          </LookupBoundary>
          <LookupBoundary
            label={t('supply-lines.supervisory-node')}
            required
            errorTitle={t('error.title')}
            errorDescription={t('error.check-connection')}
          >
            <form.AppField name="nodeId">
              {() => <NodePicker line={line} disabled={save.isPending} />}
            </form.AppField>
          </LookupBoundary>
          <LookupBoundary
            label={t('supply-lines.supplying-facility')}
            required
            errorTitle={t('error.title')}
            errorDescription={t('error.check-connection')}
          >
            <form.AppField name="facilityId">
              {() => <FacilityPicker line={line} disabled={save.isPending} />}
            </form.AppField>
          </LookupBoundary>
          <form.AppField name="description">
            {(field) => (
              <field.TextareaField
                label={t('supply-lines.view.description')}
                disabled={save.isPending}
              />
            )}
          </form.AppField>
        </FieldGroup>
      </FormDialogBody>
      <FormDialogFooter>
        <FormDialogCancel disabled={save.isPending}>{t('dialog.cancel')}</FormDialogCancel>
        <FormDialogSubmit pending={save.isPending}>{t('selv-admin.save')}</FormDialogSubmit>
      </FormDialogFooter>
    </FormDialogForm>
  );
}

type PickerProps = { line?: SupplyLine; disabled: boolean };
function withPicked(
  items: { value: string; label: string; description?: string }[],
  id?: string,
  label?: string | null,
) {
  return id && !items.some((item) => item.value === id)
    ? [...items, { value: id, label: label || id }]
    : items;
}
function ProgramPicker({ line, disabled }: PickerProps) {
  const { t } = useTranslation();
  const { data } = useSuspenseQuery(programsOptions());
  return (
    <SelectField
      label={t('supply-lines.program')}
      disabled={disabled}
      required
      items={withPicked(
        data.map((p) => ({ value: p.id, label: p.name || p.code })),
        line?.program?.id,
        line?.program?.name,
      )}
    />
  );
}
function NodePicker({ line, disabled }: PickerProps) {
  const { t } = useTranslation();
  const { data } = useSuspenseQuery(supervisoryNodesOptions());
  return (
    <ComboboxField
      label={t('supply-lines.supervisory-node')}
      disabled={disabled}
      required
      items={withPicked(
        data.map((n) => ({ value: n.id, label: n.code })),
        line?.supervisoryNode?.id,
        line?.supervisoryNode?.code,
      )}
      emptyMessage={t('data-table.no-matches')}
      clearLabel={t('data-table.clear')}
    />
  );
}
function FacilityPicker({ line, disabled }: PickerProps) {
  const { t } = useTranslation();
  const { data } = useSuspenseQuery(minimalFacilitiesOptions());
  return (
    <ComboboxField
      label={t('supply-lines.supplying-facility')}
      disabled={disabled}
      required
      items={withPicked(
        data.map((f) => ({ value: f.id, label: f.name, description: f.code })),
        line?.supplyingFacility?.id,
        line?.supplyingFacility?.name,
      )}
      emptyMessage={t('data-table.no-matches')}
      clearLabel={t('data-table.clear')}
    />
  );
}
