import { queryOptions } from '@tanstack/react-query';
import {
  fetchCombos,
  fetchDataset,
  fetchDatasets,
  fetchElements,
  fetchPeriodMappings,
  fetchRemoteDataset,
  fetchRemoteDatasets,
  fetchServer,
  fetchServers,
} from '@/features/dhis2/api/api';
import type { DhisLevel, DhisRow } from '@/features/dhis2/lib/types';
import { queryKeys } from '@/lib/key-factory';

export const serversOptions = () =>
  queryOptions({ queryKey: [...queryKeys.dhis2.all, 'servers'], queryFn: fetchServers });
export const serverOptions = (id: string, opening = 0) =>
  queryOptions({
    queryKey: [...queryKeys.dhis2.detail(id), opening],
    queryFn: () => fetchServer(id),
    gcTime: 0,
  });
export const datasetsOptions = (serverId: string) =>
  queryOptions({
    queryKey: [...queryKeys.dhis2.all, serverId, 'datasets'],
    queryFn: () => fetchDatasets(serverId),
  });
export const datasetOptions = (serverId: string, datasetId: string) =>
  queryOptions({
    queryKey: [...queryKeys.dhis2.all, serverId, datasetId],
    queryFn: () => fetchDataset(serverId, datasetId),
  });
export const remoteDatasetsOptions = (serverId: string) =>
  queryOptions({
    queryKey: [...queryKeys.dhis2.all, serverId, 'remote-datasets'],
    queryFn: () => fetchRemoteDatasets(serverId),
  });
export const remoteDatasetOptions = (serverId: string, datasetId: string) =>
  queryOptions({
    queryKey: [...queryKeys.dhis2.all, serverId, datasetId, 'remote'],
    queryFn: () => fetchRemoteDataset(serverId, datasetId),
  });
export const elementsOptions = (serverId: string, datasetId: string) =>
  queryOptions({
    queryKey: [...queryKeys.dhis2.all, serverId, datasetId, 'elements'],
    queryFn: () => fetchElements(serverId, datasetId),
  });
export const combosOptions = (serverId: string, datasetId: string) =>
  queryOptions({
    queryKey: [...queryKeys.dhis2.all, serverId, datasetId, 'combos'],
    queryFn: () => fetchCombos(serverId, datasetId),
  });
export const periodMappingsOptions = (serverId: string, datasetId: string) =>
  queryOptions({
    queryKey: [...queryKeys.dhis2.all, serverId, datasetId, 'periods'],
    queryFn: () => fetchPeriodMappings(serverId, datasetId),
  });

export const dhisListOptions = (level: DhisLevel, serverId: string, datasetId: string) =>
  queryOptions({
    queryKey: [...queryKeys.dhis2.all, 'list', level, serverId, datasetId],
    queryFn: async (): Promise<DhisRow[]> => {
      if (level === 'servers') return fetchServers();
      if (level === 'datasets') return fetchDatasets(serverId);
      return fetchElements(serverId, datasetId);
    },
  });
