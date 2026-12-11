import { type QueryClient, type QueryFunctionContext, queryOptions } from '@tanstack/react-query';
import { fetchOrderablesByIdentities } from '@/features/reference-data/api/api';
import {
  currencySettingsOptions,
  processingPeriodOptions,
  programLookupOptions,
} from '@/features/reference-data/api/queries';
import {
  fetchApprovalList,
  fetchAvailableCceCapacity,
  fetchBatchRequisitions,
  fetchConvertList,
  fetchPeriodsForInitiate,
  fetchRequisition,
  fetchStatusMessages,
  fetchUnskipSetting,
  searchRequisitions,
} from '@/features/requisitions/api/api';
import { fetchSelvDistrict, fetchSelvSummary } from '@/features/requisitions/api/selv-batch-api';
import { LOCAL_LIST_KEY } from '@/features/requisitions/hooks/use-offline-copies';
import { type ApprovalSearch, toApprovalQuery } from '@/features/requisitions/lib/approval-search';
import { type ConvertSearch, toConvertQuery } from '@/features/requisitions/lib/convert-search';
import { localApprovals, localRequisitions } from '@/features/requisitions/lib/offline-search';
import {
  readSingle,
  savedApprovedOptions,
  savedProductsOptions,
} from '@/features/requisitions/lib/offline-single';
import {
  type SelvDistrictSearch,
  summarizeDistricts,
  summaryIdentities,
} from '@/features/requisitions/lib/selv-batch-summary';
import type {
  InitiateQuery,
  RequisitionRecord,
  RequisitionsQuery,
} from '@/features/requisitions/lib/types';
import { deviceQuery } from '@/lib/device-query';
import { queryKeys } from '@/lib/key-factory';
import { LocalDataUnavailableError, onlineOrDevice } from '@/lib/local-data';
import { isDeviceAccess } from '@/lib/offline-access';
import { isOnline } from '@/lib/online';

export const availableCceCapacityOptions = (facilityId: string) =>
  queryOptions({
    queryKey: [...queryKeys.requisitions.all, 'cceCapacity', facilityId],
    queryFn: () => fetchAvailableCceCapacity(facilityId),
    staleTime: 30_000,
    retry: false,
  });

export const requisitionSearchOptions = (
  params: RequisitionsQuery,
  online = isOnline(),
  offline = false,
  timeZone = 'UTC',
) =>
  deviceQuery({
    queryKey:
      !online || offline
        ? [...LOCAL_LIST_KEY, 'view', params]
        : queryKeys.requisitions.list(params),
    online: online && !offline,
    server: () => (offline ? localRequisitions(params, timeZone) : searchRequisitions(params)),
    device: () => localRequisitions(params, timeZone),
    staleTime: 30_000,
  });

export const requisitionOptions = (id: string) =>
  deviceQuery({
    queryKey: queryKeys.requisitions.detail(id),
    online: isOnline(),
    server: () => fetchRequisition(id),
    device: async () => (await readSingle(id)).single.record,
    staleTime: 0,
  });
export const requisitionStatusMessagesOptions = (id: string) =>
  queryOptions({
    queryKey: [...queryKeys.requisitions.all, 'statusMessages', id] as const,
    queryFn: () =>
      onlineOrDevice(
        () => fetchStatusMessages(id),
        async () => (await readSingle(id)).single.references.messages,
      ),
  });

export const requisitionGridQueries = (record: RequisitionRecord) =>
  [
    savedProductsOptions(
      record.id,
      record.requisitionLineItems.map((l) => l.orderable),
    ),
    savedApprovedOptions(
      record.id,
      record.requisitionLineItems.flatMap((l) => (l.approvedProduct ? [l.approvedProduct] : [])),
    ),
    processingPeriodOptions(record.processingPeriod.id),
    currencySettingsOptions(),
    programLookupOptions(record.program.id),
  ] as const;

export const periodsForInitiateOptions = (params: InitiateQuery) =>
  queryOptions({
    queryKey: [...queryKeys.requisitions.all, 'periodsForInitiate', params] as const,
    queryFn: () => fetchPeriodsForInitiate(params),
    staleTime: 0,
  });

export const unskipSettingOptions = () =>
  queryOptions({
    queryKey: queryKeys.requisitionUnskipSetting.all,
    queryFn: fetchUnskipSetting,
  });

export const approvalListOptions = (search: ApprovalSearch, online = isOnline()) => {
  const options = deviceQuery({
    queryKey:
      !online || search.offline
        ? [...LOCAL_LIST_KEY, 'approve', search]
        : [...queryKeys.requisitions.all, 'approval', search],
    online: online && !search.offline,
    server: () =>
      search.offline ? localApprovals(search) : fetchApprovalList(toApprovalQuery(search)),
    device: () => localApprovals(search),
    staleTime: 0,
  });
  if (!online || search.offline) return options;
  return {
    ...options,
    queryFn: (context: QueryFunctionContext) =>
      onlineOrDevice(
        () => fetchApprovalList(toApprovalQuery(search)),
        (serverError) => {
          const kept = context.client.getQueryData(context.queryKey);
          if (kept !== undefined && !isDeviceAccess(kept))
            throw serverError ?? new LocalDataUnavailableError();
          return localApprovals(search);
        },
      ),
    gcTime: Infinity,
  };
};

export function hasOnlineApprovalList(client: QueryClient, search: ApprovalSearch) {
  if (search.offline) return false;
  const page = client.getQueryData(approvalListOptions(search, true).queryKey);
  return page !== undefined && !isDeviceAccess(page);
}

export const convertListOptions = (search: ConvertSearch) =>
  queryOptions({
    queryKey: [...queryKeys.requisitions.all, 'convert', search] as const,
    queryFn: () => fetchConvertList(toConvertQuery(search)),
  });

export const batchRequisitionsOptions = (ids: readonly string[]) =>
  queryOptions({
    queryKey: [...queryKeys.requisitions.all, 'batch', ids] as const,
    queryFn: () => fetchBatchRequisitions(ids),
    staleTime: 60_000,
  });

export const selvSummaryOptions = (program: string, period: string) =>
  queryOptions({
    queryKey: [...queryKeys.requisitions.all, 'selv-summary', program, period],
    queryFn: async () => {
      const summary = await fetchSelvSummary(program, period);
      const products = await fetchOrderablesByIdentities(summaryIdentities(summary));
      return { summary, ...summarizeDistricts(summary, products) };
    },
  });
export const districtOptions = (search: SelvDistrictSearch, nodes: readonly string[]) =>
  queryOptions({
    queryKey: [
      ...queryKeys.requisitions.all,
      'approval',
      'selv',
      search.program,
      search.processingPeriod,
      search.district,
      nodes,
    ],
    queryFn: async () => {
      if (!search.program || !search.processingPeriod || !search.district)
        return { content: [], totalElements: 0, totalPages: 0 };
      const summary = await fetchSelvSummary(search.program, search.processingPeriod);
      const content = await fetchSelvDistrict(summary, search.district, nodes);
      return { content, totalElements: content.length, totalPages: 1 };
    },
  });
