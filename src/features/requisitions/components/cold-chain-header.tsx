import { AlertTriangleIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RecordSummaryField } from '@/components/display/record-summary';
import type { useColdChain } from '@/features/requisitions/hooks/use-cold-chain';

export function ColdChainHeader({
  volume,
  available,
  excess,
  state,
}: ReturnType<typeof useColdChain>) {
  const { t, i18n } = useTranslation();
  const litres = (value: number) =>
    t('requisitions.cold-chain.litres', {
      value: new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 20 }).format(value),
    });
  const value = (text: string) => (
    <span className={excess > 0 ? 'inline-flex items-center gap-1 text-destructive' : undefined}>
      {excess > 0 && (
        <AlertTriangleIcon
          aria-label={t('requisitions.cold-chain.over-capacity')}
          className="size-4 shrink-0"
        />
      )}
      {text}
    </span>
  );
  return (
    <>
      <RecordSummaryField label={t('requisitions.cold-chain.capacity')}>
        {value(
          state === 'ready' && available !== undefined
            ? litres(available)
            : t(`requisitions.cold-chain.${state === 'error' ? 'error' : 'calculating'}`),
        )}
      </RecordSummaryField>
      <RecordSummaryField label={t('requisitions.cold-chain.volume')}>
        {value(litres(volume))}
      </RecordSummaryField>
    </>
  );
}
