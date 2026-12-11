import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { facilityOptions, processingPeriodOptions } from '@/features/reference-data/api/queries';
import { RequisitionHeader } from '@/features/requisitions/components/requisition-header';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';

it('shows the facility own zone as Region and omits District', () => {
  const client = new QueryClient();
  client.setQueryData(facilityOptions('facility').queryKey, {
    id: 'facility',
    code: 'F1',
    active: true,
    enabled: true,
    type: { id: 'type', code: 'TYPE', name: 'Type' },
    name: 'Facility',
    geographicZone: {
      id: 'own',
      code: 'OWN',
      name: 'Own Zone',
      level: { name: 'District' },
      parent: { id: 'parent', code: 'PARENT', name: 'Parent Zone', level: { name: 'Region' } },
    },
  });
  client.setQueryData(processingPeriodOptions('period').queryKey, {
    id: 'period',
    name: 'November',
    durationInMonths: 1,
    startDate: '2026-11-01',
    endDate: '2026-11-30',
  });
  const record = {
    facility: { id: 'facility' },
    processingPeriod: { id: 'period' },
    status: 'INITIATED',
  } as RequisitionRecord;
  render(
    <QueryClientProvider client={client}>
      <RequisitionHeader record={record} />
    </QueryClientProvider>,
  );
  expect(screen.getByText('requisitions.requisition.region')).toBeInTheDocument();
  expect(screen.getByText('Own Zone')).toBeInTheDocument();
  expect(screen.queryByText('Parent Zone')).not.toBeInTheDocument();
  expect(screen.queryByText('requisitions.requisition.district')).not.toBeInTheDocument();
  client.clear();
});
