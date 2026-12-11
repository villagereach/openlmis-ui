import { useQueries } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/components/app-shell/list-error';
import { DataTableCard, DataTableHeaderLabel } from '@/components/data-table/data-table';
import { CardBand, CardList, CardListItem, CardRows } from '@/components/display/card-list';
import { SettingsItem } from '@/components/form/settings-list';
import { ActionTooltip } from '@/components/shared/action-tooltip';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { RIGHTS } from '@/features/auth/lib/rights';
import { fetchPhysicalInventoryReport } from '@/features/stock-events/api/physical-inventory-api';
import { physicalInventoryHistoryOptions } from '@/features/stock-events/api/physical-inventory-queries';
import { inventoryFormats } from '@/features/stock-events/lib/physical-inventory-format';
import type { PhysicalInventoryHistory } from '@/features/stock-events/lib/physical-inventory-types';
import { inventoryHistoryRows } from '@/features/stock-events/lib/selv-inventory-history';
import { useCardLayout } from '@/hooks/use-card-view';
import { usePrintReport } from '@/hooks/use-print-report';
import { orEmpty } from '@/lib/empty-value';
import { openReport } from '@/lib/open-report';

type Props = {
  programs: readonly { id: string; label: string }[];
  facilityId: string;
  userId: string;
  pending: boolean;
  onStart: (programId: string) => void;
  onContinue: (programId: string) => void;
};

export function SelvInventoryHistory(props: Props) {
  const { t, i18n } = useTranslation();
  const { cards, measure } = useCardLayout<HTMLDivElement>();
  const history = useQueries({
    queries: props.programs.map((program) =>
      physicalInventoryHistoryOptions({ programId: program.id, facilityId: props.facilityId }),
    ),
  });
  const labels = [
    t('stock-programs.program'),
    t('physical-inventory.status'),
    t('physical-inventory.occurred-date'),
    t('stock-events.signature'),
    t('physical-inventory.actions'),
  ];
  const rows = props.programs.flatMap((program, index) => {
    const result = history[index];
    if (!result.isSuccess) return [];
    return inventoryHistoryRows(result.data).map((inventory) => ({ program, inventory }));
  });
  const failed = history.filter((result) => result.isError);
  return (
    <div ref={measure} className="flex flex-col gap-4">
      {failed.length > 0 && (
        <ListError
          title={t('physical-inventory.list-load-error-title')}
          description={t('physical-inventory.list-load-error-description')}
          error={failed[0].error}
          reset={() => {
            for (const result of failed) void result.refetch();
          }}
        />
      )}
      {history.some((result) => result.isPending) && (
        <div className="h-24" aria-busy>
          <Skeleton fill />
        </div>
      )}
      {cards ? (
        <CardList>
          {rows.map(({ program, inventory }) => (
            <CardListItem key={inventory?.id ?? program.id}>
              <CardBand>
                <bdi>{program.label}</bdi>
                <HistoryAction {...props} programId={program.id} inventory={inventory} />
              </CardBand>
              <CardRows>
                <SettingsItem label={labels[1]}>
                  <HistoryStatus inventory={inventory} />
                </SettingsItem>
                <SettingsItem label={labels[2]}>
                  {inventory?.occurredDate
                    ? inventoryFormats(i18n.language).date(inventory.occurredDate)
                    : orEmpty(null)}
                </SettingsItem>
                <SettingsItem label={labels[3]}>
                  <bdi>{orEmpty(inventory?.signature)}</bdi>
                </SettingsItem>
              </CardRows>
            </CardListItem>
          ))}
        </CardList>
      ) : (
        <DataTableCard>
          <Table>
            <TableHeader surface="muted">
              <TableRow>
                {labels.map((label) => (
                  <TableHead key={label}>
                    <DataTableHeaderLabel>{label}</DataTableHeaderLabel>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ program, inventory }) => (
                <TableRow key={inventory?.id ?? program.id}>
                  <TableCell>
                    <bdi>{program.label}</bdi>
                  </TableCell>
                  <TableCell>
                    <HistoryStatus inventory={inventory} />
                  </TableCell>
                  <TableCell>
                    {inventory?.occurredDate
                      ? inventoryFormats(i18n.language).date(inventory.occurredDate)
                      : orEmpty(null)}
                  </TableCell>
                  <TableCell>
                    <bdi>{orEmpty(inventory?.signature)}</bdi>
                  </TableCell>
                  <TableCell>
                    <HistoryAction {...props} programId={program.id} inventory={inventory} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataTableCard>
      )}
    </div>
  );
}

function HistoryStatus({ inventory }: { inventory: PhysicalInventoryHistory | null }) {
  const { t } = useTranslation();
  return (
    <Badge variant={inventory?.isDraft ? 'info' : inventory ? 'success' : 'secondary'}>
      {t(
        inventory?.isDraft
          ? 'physical-inventory.draft'
          : inventory
            ? 'selv.physical-inventory.submitted'
            : 'physical-inventory.not-started',
      )}
    </Badge>
  );
}

function HistoryAction({
  inventory,
  programId,
  ...props
}: Props & { inventory: PhysicalInventoryHistory | null; programId: string }) {
  const { t } = useTranslation();
  if (inventory && !inventory.isDraft)
    return <HistoryPrint inventory={inventory} userId={props.userId} />;
  return (
    <Button
      disabled={props.pending}
      onClick={() => (inventory ? props.onContinue(programId) : props.onStart(programId))}
    >
      {t(inventory ? 'physical-inventory.continue' : 'physical-inventory.start')}
    </Button>
  );
}

function HistoryPrint({
  inventory,
  userId,
}: {
  inventory: PhysicalInventoryHistory;
  userId: string;
}) {
  const { t } = useTranslation();
  const print = usePrintReport({
    userId,
    facilityId: inventory.facilityId,
    programId: inventory.programId,
    right: RIGHTS.stockInventoriesEdit,
    request: (language) => fetchPhysicalInventoryReport(inventory.id, false, language),
    onReport: () =>
      openReport(`physical_inventory_${inventory.id}.pdf`, t('physical-inventory.print-loading')),
    successTitle: t('physical-inventory.printed-title'),
    successDescription: t('physical-inventory.printed-description'),
    errorTitle: t('physical-inventory.print-error-title'),
    errorDescription: t('error.description'),
    refusedDescription: t('physical-inventory.print-refused'),
  });
  return (
    <ActionTooltip reason={print.disabledReason}>
      <Button variant="outline" disabled={print.offline || print.isPending} onClick={print.print}>
        {t('physical-inventory.print')}
      </Button>
    </ActionTooltip>
  );
}
