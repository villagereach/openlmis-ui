import { useQueryClient } from '@tanstack/react-query';
import { Loader2Icon, Trash2Icon } from 'lucide-react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ErrorAlert } from '@/components/display/dialog-parts';
import { useDialogTarget } from '@/components/form-dialog/use-dialog-target';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText } from '@/lib/api-error';
import { reportApiError } from '@/lib/report-error';

export function SelvDeleteDialog({
  target,
  title,
  description,
  remove,
  queryKey,
  onClose,
  errorToast = false,
  focusAfterDelete,
}: {
  errorToast?: boolean;
  focusAfterDelete: () => HTMLElement | null;
  target: string | undefined;
  title: string;
  description: string;
  remove: (id: string) => Promise<void>;
  queryKey: readonly unknown[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const cancel = useRef<HTMLButtonElement>(null);
  const { shown, close, dialogProps } = useDialogTarget(target, onClose);
  const mutation = useSessionMutation({
    mutationFn: remove,
    onError: (error) => {
      reportApiError(error);
      const description = apiErrorText(error, 'error.description', t, { write: true });
      if (errorToast && description !== null)
        toast.error(t('selv-admin.delete-error'), { description });
    },
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey });
      toast.success(t('selv-admin.deleted'), { description: t('selv-admin.deleted-description') });
      close();
    },
  });
  const props = dialogProps(mutation.isPending);
  return (
    <AlertDialog
      {...props}
      onOpenChangeComplete={(open) => {
        props.onOpenChangeComplete(open);
        if (!open) mutation.reset();
      }}
    >
      <AlertDialogContent
        initialFocus={cancel}
        finalFocus={() => {
          if (!mutation.isSuccess) return true;
          return focusAfterDelete() ?? true;
        }}
      >
        <AlertDialogHeader>
          <AlertDialogMedia>
            <Trash2Icon />
          </AlertDialogMedia>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {mutation.isError && (
          <ErrorAlert
            title={t('selv-admin.delete-error')}
            description={apiErrorText(mutation.error, 'error.description', t, { write: true })}
          />
        )}
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancel} disabled={mutation.isPending}>
            {t('dialog.cancel')}
          </AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={mutation.isPending}
            focusableWhenDisabled
            onClick={() => shown && mutation.mutate(shown)}
          >
            {mutation.isPending && (
              <Loader2Icon className="animate-spin" data-icon="inline-start" />
            )}
            {t('selv-admin.delete')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
