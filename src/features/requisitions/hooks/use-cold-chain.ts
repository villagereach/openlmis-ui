import { useQuery, useSuspenseQueries } from '@tanstack/react-query';
import {
  availableCceCapacityOptions,
  requisitionGridQueries,
} from '@/features/requisitions/api/queries';
import { orderVolume, overCapacity } from '@/features/requisitions/lib/cold-chain';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';
import { useOnline } from '@/lib/online';

export function useColdChain(record: RequisitionRecord) {
  const online = useOnline();
  const capacity = useQuery({
    ...availableCceCapacityOptions(record.facility.id),
    enabled: online,
  });
  const [productsQuery, approvedQuery, periodQuery] = requisitionGridQueries(record);
  const [{ data: products }, { data: approved }, { data: period }] = useSuspenseQueries({
    queries: [productsQuery, approvedQuery, periodQuery],
  });
  const volume = orderVolume(record, products, approved, period.durationInMonths);
  const available =
    online && capacity.isSuccess && !capacity.isFetching ? capacity.data : undefined;
  return {
    volume,
    available,
    excess: overCapacity(volume, available),
    state:
      !online || capacity.isError ? 'error' : available === undefined ? 'calculating' : 'ready',
  } as const;
}
