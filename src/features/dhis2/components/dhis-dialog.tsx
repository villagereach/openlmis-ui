import { useIsMutating } from '@tanstack/react-query';
import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import { DialogLoadError, DialogNotFound, FieldSkeleton } from '@/components/display/dialog-parts';
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
  FormDialogSubmit,
  FormDialogTitle,
} from '@/components/form-dialog/form-dialog';
import { useDialogTarget } from '@/components/form-dialog/use-dialog-target';
import { FieldGroup } from '@/components/ui/field';
import { dhisSaveKey } from '@/features/dhis2/components/dhis-form';
import {
  DatasetForm,
  ElementForm,
  PeriodForm,
  ServerForm,
  SyncForm,
} from '@/features/dhis2/components/dhis-forms';
import type { DhisLevel } from '@/features/dhis2/lib/types';
import { useOpening } from '@/hooks/use-opening';
import { isNotFound } from '@/lib/http';
import type { Permissions } from '@/lib/permissions';
import { RIGHTS } from '@/lib/rights';

export function DhisDialog({
  level,
  target,
  serverId,
  datasetId,
  permissions,
  onClose,
}: {
  level: DhisLevel;
  target?: string;
  serverId: string;
  datasetId: string;
  permissions: Permissions;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { shown, close, dialogProps } = useDialogTarget(target, onClose);
  const opening = useOpening(target);
  const pending = useIsMutating({ mutationKey: dhisSaveKey }) > 0;
  const [mode, selected] = (shown ?? '').split(':');
  const title: ParseKeys =
    mode === 'sync'
      ? 'dhis2.sync'
      : mode === 'period'
        ? 'dhis2.map-periods'
        : level === 'servers' && shown !== 'new'
          ? 'dhis2.edit-server'
          : `dhis2.add-${level}`;
  const allowed = mode !== 'period' || permissions.rights.has(RIGHTS.manageDhis2Periods);
  const skeletonFields: ParseKeys[] =
    mode === 'sync'
      ? ['dhis2.facility', 'dhis2.processing-period']
      : mode === 'period'
        ? [
            'dhis2.name',
            'dhis2.source',
            'dhis2.dhis-period',
            'dhis2.processing-schedule',
            'dhis2.processing-period',
            'dhis2.start-date',
            'dhis2.end-date',
          ]
        : level === 'servers'
          ? ['dhis2.name', 'dhis2.url', 'dhis2.username', 'dhis2.password']
          : level === 'datasets'
            ? ['dhis2.dataset', 'dhis2.schedule', 'dhis2.hour', 'dhis2.minute']
            : [
                'dhis2.name',
                'dhis2.source',
                'dhis2.indicator',
                'dhis2.product',
                'dhis2.data-element',
              ];

  return (
    <FormDialog {...dialogProps(pending)}>
      {shown && (
        <QueryBoundary
          resetKey={`${shown}-${opening}`}
          pendingFallback={
            <>
              <FormDialogHeader>
                <FormDialogTitle>{t(title)}</FormDialogTitle>
              </FormDialogHeader>
              <FormDialogBody>
                <FieldGroup>
                  {skeletonFields.map((key) => (
                    <FieldSkeleton key={key} label={t(key)} required />
                  ))}
                </FieldGroup>
              </FormDialogBody>
              <FormDialogFooter>
                <FormDialogCancel>{t('dialog.cancel')}</FormDialogCancel>
                <FormDialogSubmit disabled>
                  {t(mode === 'sync' ? 'dhis2.sync' : 'selv-admin.save')}
                </FormDialogSubmit>
              </FormDialogFooter>
            </>
          }
          errorComponent={({ error, reset }) =>
            isNotFound(error) ? (
              <DialogNotFound title={t(title)} description={t('dhis2.not-found')} />
            ) : (
              <DialogLoadError
                title={t(title)}
                error={error}
                errorTitle={t('error.title')}
                onRetry={reset}
              />
            )
          }
        >
          {!allowed ? (
            <DialogNotFound title={t('no-access.title')} description={t('no-access.description')} />
          ) : mode === 'sync' && selected ? (
            <SyncForm
              key={`${shown}-${opening}`}
              serverId={serverId}
              datasetId={selected}
              permissions={permissions}
              onDone={close}
            />
          ) : mode === 'period' && selected ? (
            <PeriodForm
              key={`${shown}-${opening}`}
              serverId={serverId}
              datasetId={selected}
              onDone={close}
            />
          ) : level === 'servers' ? (
            <ServerForm
              key={`${shown}-${opening}`}
              target={shown}
              opening={opening}
              onDone={close}
            />
          ) : level === 'datasets' && shown === 'new' ? (
            <DatasetForm key={opening} serverId={serverId} onDone={close} />
          ) : level === 'elements' && shown === 'new' ? (
            <ElementForm key={opening} serverId={serverId} datasetId={datasetId} onDone={close} />
          ) : (
            <DialogNotFound title={t(title)} description={t('dhis2.not-found')} />
          )}
        </QueryBoundary>
      )}
    </FormDialog>
  );
}
