import { useSuspenseQueries, useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  addDataset,
  addElement,
  addPeriodMapping,
  saveServer,
  syncDataset,
} from '@/features/dhis2/api/api';
import {
  combosOptions,
  elementsOptions,
  periodMappingsOptions,
  remoteDatasetOptions,
  remoteDatasetsOptions,
  serverOptions,
} from '@/features/dhis2/api/queries';
import { type DhisField, DhisForm, type DhisValues } from '@/features/dhis2/components/dhis-form';
import {
  INDICATOR_KEYS,
  INDICATORS,
  scheduleOffset,
  syncFacilities,
} from '@/features/dhis2/lib/policy';
import {
  allOrderablesOptions,
  minimalFacilitiesOptions,
  processingPeriodsOptions,
  processingSchedulesOptions,
} from '@/features/reference-data/api/queries';
import type { Permissions } from '@/lib/permissions';

const requiredName = (name = '') =>
  /^[^-\s][0-9a-zA-Z\s]{2,49}$/.test(name) ? {} : { name: 'dhis2.invalid-name' };
const nameField: DhisField = { name: 'name', label: 'dhis2.name', required: true, maxLength: 50 };
export function ServerForm({
  target,
  opening,
  onDone,
}: {
  target: string;
  opening: number;
  onDone: () => void;
}) {
  return target === 'new' ? (
    <ServerFields onDone={onDone} />
  ) : (
    <ExistingServer target={target} opening={opening} onDone={onDone} />
  );
}
function ExistingServer({
  target,
  opening,
  onDone,
}: {
  target: string;
  opening: number;
  onDone: () => void;
}) {
  const { data } = useSuspenseQuery(serverOptions(target, opening));
  return <ServerFields saved={data} onDone={onDone} />;
}
function ServerFields({
  saved,
  onDone,
}: {
  saved?: { id: string; name: string; url: string; username: string };
  onDone: () => void;
}) {
  return (
    <DhisForm
      title={saved ? 'dhis2.edit-server' : 'dhis2.add-servers'}
      defaults={{
        name: saved?.name ?? '',
        url: saved?.url ?? '',
        username: saved?.username ?? '',
        password: '',
      }}
      fields={() => [
        nameField,
        { name: 'url', label: 'dhis2.url', required: true, maxLength: 100 },
        { name: 'username', label: 'dhis2.username', required: true, maxLength: 50 },
        {
          name: 'password',
          label: 'dhis2.password',
          type: 'password',
          required: !saved,
          description: saved ? 'dhis2.keep-password' : undefined,
        },
      ]}
      validate={(values) => {
        try {
          const url = new URL(values.url ?? '');
          if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password)
            return {};
        } catch {}
        return { url: 'dhis2.invalid-url' };
      }}
      submit={(values) =>
        saveServer(saved?.id, {
          name: values.name ?? '',
          url: values.url ?? '',
          username: values.username ?? '',
          password: values.password ?? '',
        })
      }
      onDone={onDone}
    />
  );
}
export function DatasetForm({ serverId, onDone }: { serverId: string; onDone: () => void }) {
  const { t } = useTranslation();
  const { data } = useSuspenseQuery(remoteDatasetsOptions(serverId));
  const numbers = (start: number, end: number) =>
    Array.from({ length: end - start + 1 }, (_, index) => ({
      value: String(start + index),
      label: String(start + index),
    }));
  const frequencies = [
    { value: 'MONTHLY', label: t('dhis2.monthly') },
    { value: 'WEEKLY', label: t('dhis2.weekly') },
    { value: 'DAILY', label: t('dhis2.daily') },
  ];
  const weekdays = [
    'dhis2.monday',
    'dhis2.tuesday',
    'dhis2.wednesday',
    'dhis2.thursday',
    'dhis2.friday',
    'dhis2.saturday',
    'dhis2.sunday',
  ] as const;
  return (
    <DhisForm
      title="dhis2.add-datasets"
      defaults={{ dataset: '', frequency: '', day: '', hour: '0', minute: '0' }}
      dependsOn={['frequency']}
      fields={(values) => [
        {
          name: 'dataset',
          label: 'dhis2.dataset',
          type: 'combo',
          required: true,
          items: data.map((dataset) => ({ value: dataset.id, label: dataset.displayName })),
        },
        {
          name: 'frequency',
          label: 'dhis2.schedule',
          type: 'select',
          required: true,
          items: frequencies,
          clear: ['day'],
        },
        ...(values.frequency === 'DAILY'
          ? []
          : [
              {
                name: 'day',
                label: 'dhis2.day',
                type: 'select',
                required: true,
                disabled: !values.frequency,
                items:
                  values.frequency === 'WEEKLY'
                    ? weekdays.map((key, index) => ({ value: String(index + 1), label: t(key) }))
                    : numbers(1, 30),
              } as DhisField,
            ]),
        {
          name: 'hour',
          label: 'dhis2.hour',
          type: 'select',
          required: true,
          items: numbers(0, 23),
        },
        {
          name: 'minute',
          label: 'dhis2.minute',
          type: 'select',
          required: true,
          items: numbers(0, 59),
        },
      ]}
      submit={async (values) => {
        const dataset = data.find((item) => item.id === values.dataset);
        if (!dataset) throw new Error('Missing dataset');
        await addDataset(serverId, {
          name: dataset.displayName,
          dhisDatasetId: dataset.id,
          cronExpression: values.frequency ?? '',
          timeOffset: scheduleOffset(
            values.frequency ?? '',
            Number(values.day),
            Number(values.hour),
            Number(values.minute),
          ),
        });
      }}
      onDone={onDone}
    />
  );
}
export function ElementForm({
  serverId,
  datasetId,
  onDone,
}: {
  serverId: string;
  datasetId: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [{ data: combos }, { data: products }, { data: mappings }] = useSuspenseQueries({
    queries: [
      combosOptions(serverId, datasetId),
      allOrderablesOptions(),
      elementsOptions(serverId, datasetId),
    ],
  });
  const productNames = [
    ...new Set(
      products
        .map((product) => product.fullProductName)
        .filter((name): name is string => Boolean(name)),
    ),
  ];
  return (
    <DhisForm
      title="dhis2.add-elements"
      defaults={{ name: '', source: 'Requisition', indicator: '', product: '', combo: '' }}
      fields={() => [
        nameField,
        {
          name: 'source',
          label: 'dhis2.source',
          type: 'select',
          required: true,
          items: [{ value: 'Requisition', label: t('dhis2.requisition') }],
        },
        {
          name: 'indicator',
          label: 'dhis2.indicator',
          type: 'select',
          required: true,
          items: INDICATORS.map((value, index) => ({
            value,
            label: t(INDICATOR_KEYS[index] ?? 'dhis2.indicator'),
          })),
        },
        {
          name: 'product',
          label: 'dhis2.product',
          type: 'combo',
          required: true,
          items: productNames.map((name) => ({ value: name, label: name })),
        },
        {
          name: 'combo',
          label: 'dhis2.data-element',
          type: 'combo',
          required: true,
          items: combos.map((combo, index) => ({
            value: String(index),
            label: combo.fullComboName,
          })),
        },
      ]}
      validate={(values) => ({
        ...requiredName(values.name ?? ''),
        ...(mappings.some((item) => item.name === values.name)
          ? { name: 'dhis2.duplicate-name' }
          : {}),
      })}
      submit={async (values) => {
        const combo = combos[Number(values.combo)];
        if (!combo) throw new Error('Missing element combination');
        await addElement(serverId, datasetId, {
          name: values.name ?? '',
          source: 'Requisition',
          indicator: values.indicator ?? '',
          orderable: values.product ?? '',
          element: combo.element,
          categoryCombo: combo.categoryCombo,
        });
      }}
      onDone={onDone}
    />
  );
}
export function PeriodForm({
  serverId,
  datasetId,
  onDone,
}: {
  serverId: string;
  datasetId: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [{ data: remote }, { data: schedules }, { data: periods }] = useSuspenseQueries({
    queries: [
      remoteDatasetOptions(serverId, datasetId),
      processingSchedulesOptions(),
      processingPeriodsOptions({ sort: 'startDate,desc' }),
    ],
  });
  const recent = (values: DhisValues) =>
    periods
      .filter((period) => period.processingSchedule?.id === values.schedule)
      .toSorted((a, b) => b.startDate.localeCompare(a.startDate))
      .slice(0, 4);
  return (
    <DhisForm
      title="dhis2.map-periods"
      defaults={{
        name: '',
        source: 'Requisition',
        dhisPeriod: remote.periodType ?? '',
        schedule: '',
        period: '',
      }}
      dependsOn={['schedule', 'period']}
      fields={(values) => {
        const period = recent(values).find((item) => item.id === values.period);
        return [
          nameField,
          {
            name: 'source',
            label: 'dhis2.source',
            type: 'select',
            required: true,
            items: [{ value: 'Requisition', label: t('dhis2.requisition') }],
          },
          { name: 'dhisPeriod', label: 'dhis2.dhis-period', required: true, disabled: true },
          {
            name: 'schedule',
            label: 'dhis2.processing-schedule',
            type: 'combo',
            required: true,
            items: schedules.map((schedule) => ({ value: schedule.id, label: schedule.name })),
            clear: ['period'],
          },
          {
            name: 'period',
            label: 'dhis2.processing-period',
            type: 'combo',
            required: true,
            disabled: !values.schedule,
            items: recent(values).map((item) => ({
              value: item.id,
              label: `${item.name} (${item.startDate} - ${item.endDate})`,
            })),
          },
          {
            name: 'startDate',
            label: 'dhis2.start-date',
            type: 'display',
            display: period?.startDate,
          },
          { name: 'endDate', label: 'dhis2.end-date', type: 'display', display: period?.endDate },
        ];
      }}
      validate={(values) => requiredName(values.name ?? '')}
      submit={async (values) => {
        const period = recent(values).find((item) => item.id === values.period);
        if (!period || !remote.periodType) throw new Error('Missing processing period');
        await addPeriodMapping(serverId, datasetId, {
          name: values.name ?? '',
          source: 'Requisition',
          dhisPeriod: remote.periodType,
          processingPeriodId: period.id,
          startDate: period.startDate,
          endDate: period.endDate,
        });
      }}
      onDone={onDone}
    />
  );
}
export function SyncForm({
  serverId,
  datasetId,
  permissions,
  onDone,
}: {
  serverId: string;
  datasetId: string;
  permissions: Permissions;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [{ data: periods }, { data: allFacilities }] = useSuspenseQueries({
    queries: [periodMappingsOptions(serverId, datasetId), minimalFacilitiesOptions()],
  });
  const facilities = syncFacilities(permissions, allFacilities);
  return (
    <DhisForm
      title="dhis2.sync"
      sync
      defaults={{ facility: '', period: '' }}
      fields={() => [
        {
          name: 'facility',
          label: 'dhis2.facility',
          type: 'combo',
          required: true,
          items: facilities.length
            ? [
                { value: '*', label: t('dhis2.select-all') },
                ...facilities.map((facility) => ({
                  value: facility.code,
                  label: `${facility.name} (${facility.code})`,
                })),
              ]
            : [],
          description: facilities.length ? undefined : 'dhis2.no-facilities',
        },
        {
          name: 'period',
          label: 'dhis2.processing-period',
          type: 'combo',
          required: true,
          items: periods.map((period) => ({ value: period.id, label: period.name })),
        },
      ]}
      submit={(values) =>
        syncDataset(
          serverId,
          datasetId,
          values.period ?? '',
          values.facility === '*'
            ? facilities.map((facility) => facility.code)
            : facilities
                .filter((facility) => facility.code === values.facility)
                .map((facility) => facility.code),
        )
      }
      onDone={onDone}
    />
  );
}
