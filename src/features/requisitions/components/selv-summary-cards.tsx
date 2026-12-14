import { Link } from '@tanstack/react-router';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import type { summarizeDistricts } from '@/features/requisitions/lib/selv-batch-summary';

type Summary = ReturnType<typeof summarizeDistricts>;
export function SelvSummaryCards({
  data,
  program,
  period,
  disabled,
  onApprove,
  requisitionIds,
}: {
  data: Summary;
  requisitionIds: Readonly<Record<string, readonly string[]>>;
  program: string;
  period: string;
  disabled: boolean;
  onApprove: (district: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const number = new Intl.NumberFormat(i18n.language);
  const money = new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const fields = [
    ['stockOnHand', 'selv.batch.stock'],
    ['requestedQuantity', 'selv.batch.requested'],
    ['cost', 'selv.batch.cost'],
  ] as const;
  const groups = [
    ...data.districts.map((district) => ({
      id: `district:${district}`,
      title: district,
      district,
      rows: data.rows.flatMap((row) =>
        row.districts[district] ? [{ product: row.product, values: row.districts[district] }] : [],
      ),
      cost: data.districtCosts[district],
    })),
    {
      id: 'total',
      title: t('selv.batch.total'),
      district: undefined,
      rows: data.rows.map((row) => ({ product: row.product, values: row.total })),
      cost: data.cost,
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <Card key={group.id}>
          <CardHeader>
            <CardTitle>{group.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4">
              {group.rows.map(({ product, values }) => (
                <section key={product.id} className="flex flex-col gap-2">
                  <h3 className="font-medium text-sm">
                    {product.productCode} - {product.fullProductName}
                  </h3>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    {fields.map(([field, label]) => (
                      <Fragment key={field}>
                        <dt className="text-muted-foreground">{t(label)}</dt>
                        <dd className="text-end tabular-nums">
                          {(field === 'cost' ? money : number).format(values[field])}
                        </dd>
                      </Fragment>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          </CardContent>
          <CardFooter>
            <div className="flex w-full flex-col gap-3">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span>{t('selv.batch.cost')}</span>
                <span className="font-medium tabular-nums">{money.format(group.cost)}</span>
              </div>
              {group.district !== undefined && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    nativeButton={false}
                    variant="outline"
                    disabled={disabled}
                    render={
                      <Link
                        to="/requisitions/selv-approval-list"
                        search={{ district: group.district, program, processingPeriod: period }}
                      />
                    }
                  >
                    {t('selv.batch.edit')}
                  </Button>
                  <Button
                    disabled={disabled || !requisitionIds[group.district]?.length}
                    onClick={() => group.district !== undefined && onApprove(group.district)}
                  >
                    {t('selv.batch.title')}
                  </Button>
                </div>
              )}
            </div>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
