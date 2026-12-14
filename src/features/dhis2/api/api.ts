import { isAxiosError } from 'axios';
import type {
  DhisDataset,
  DhisElement,
  DhisServer,
  ElementCombo,
  PeriodMapping,
  RemoteDataset,
  ServerValues,
} from '@/features/dhis2/lib/types';
import { client } from '@/integrations/axios';
import { assertSessionScope, getSessionScope } from '@/lib/session-scope';

export const serverPath = (id: string) => `/serverConfiguration/${encodeURIComponent(id)}`;
export const datasetPath = (serverId: string, datasetId: string) =>
  `${serverPath(serverId)}/datasets/${encodeURIComponent(datasetId)}`;

async function readAll<T>(path: string, pick: (value: T) => T) {
  const scope = getSessionScope();
  const rows: T[] = [];
  let page = 0;
  let totalPages = 1;
  do {
    assertSessionScope(scope);
    const { data } = await client.get<{ content: T[]; totalPages: number }>(path, {
      params: { page, size: 100 },
    });
    assertSessionScope(scope);
    rows.push(...data.content.map(pick));
    totalPages = data.totalPages;
    page++;
  } while (page < totalPages);
  return rows;
}
const serverSummary = ({ id, name, url, username }: DhisServer): DhisServer => ({
  id,
  name,
  url,
  username,
});
const datasetSummary = ({
  id,
  name,
  dhisDatasetId,
  cronExpression,
  timeOffset,
}: DhisDataset): DhisDataset => ({ id, name, dhisDatasetId, cronExpression, timeOffset });
const elementSummary = ({
  id,
  name,
  source,
  indicator,
  orderable,
  element,
  categoryCombo,
}: DhisElement): DhisElement => ({
  id,
  name,
  source,
  indicator,
  orderable,
  element,
  categoryCombo,
});
const periodSummary = ({
  id,
  name,
  source,
  dhisPeriod,
  processingPeriodId,
  startDate,
  endDate,
}: PeriodMapping): PeriodMapping => ({
  id,
  name,
  source,
  dhisPeriod,
  processingPeriodId,
  startDate,
  endDate,
});
export const fetchServers = () => readAll<DhisServer>('/serverConfiguration', serverSummary);
export async function fetchServer(id: string) {
  const { data } = await client.get<DhisServer>(serverPath(id));
  return serverSummary(data);
}
export async function saveServer(id: string | undefined, values: ServerValues) {
  const scope = getSessionScope();
  try {
    if (id) {
      const { data } = await client.get<ServerValues>(serverPath(id));
      assertSessionScope(scope);
      await client.put(serverPath(id), { ...values, password: values.password || data.password });
    } else await client.post('/serverConfiguration', values);
  } catch (error) {
    if (isAxiosError(error)) {
      if (error.config) error.config.data = undefined;
      if (error.response) error.response.data = undefined;
    }
    throw error;
  }
}
export async function deleteServer(id: string) {
  await client.delete(serverPath(id));
}
export const fetchDatasets = (id: string) =>
  readAll<DhisDataset>(`${serverPath(id)}/datasets`, datasetSummary);
export async function fetchDataset(serverId: string, datasetId: string) {
  const { data } = await client.get<DhisDataset>(datasetPath(serverId, datasetId));
  return datasetSummary(data);
}
export const fetchRemoteDatasets = (id: string) =>
  readAll<RemoteDataset>(`${serverPath(id)}/dhisDatasets`, ({ id, displayName }) => ({
    id,
    displayName,
  }));
export async function fetchRemoteDataset(serverId: string, datasetId: string) {
  const { data } = await client.get<RemoteDataset>(
    `${serverPath(serverId)}/dhisDatasets/${encodeURIComponent(datasetId)}`,
  );
  return { id: data.id, displayName: data.displayName, periodType: data.periodType };
}
export async function addDataset(serverId: string, values: Omit<DhisDataset, 'id'>) {
  await client.post(`${serverPath(serverId)}/datasets`, { ...values, serverDto: { id: serverId } });
}
export async function deleteDataset(serverId: string, id: string) {
  await client.delete(datasetPath(serverId, id));
}
export const fetchElements = (serverId: string, datasetId: string) =>
  readAll<DhisElement>(`${datasetPath(serverId, datasetId)}/elements`, elementSummary);
export const fetchCombos = (serverId: string, datasetId: string) =>
  readAll<ElementCombo>(
    `${datasetPath(serverId, datasetId)}/elementsAndCombos`,
    ({ fullComboName, element, categoryCombo }) => ({ fullComboName, element, categoryCombo }),
  );
export async function addElement(
  serverId: string,
  datasetId: string,
  values: Omit<DhisElement, 'id'>,
) {
  await client.post(`${datasetPath(serverId, datasetId)}/elements`, values);
}
export async function deleteElement(serverId: string, datasetId: string, id: string) {
  await client.delete(`${datasetPath(serverId, datasetId)}/elements/${encodeURIComponent(id)}`);
}
export const fetchPeriodMappings = (serverId: string, datasetId: string) =>
  readAll<PeriodMapping>(`${datasetPath(serverId, datasetId)}/periodMappings`, periodSummary);
export async function addPeriodMapping(
  serverId: string,
  datasetId: string,
  values: Omit<PeriodMapping, 'id'>,
) {
  await client.post(`${datasetPath(serverId, datasetId)}/periodMappings`, {
    ...values,
    datasetDto: { id: datasetId, serverDto: { id: serverId } },
  });
}
export async function syncDataset(
  serverId: string,
  datasetId: string,
  periodMappingId: string,
  facilityCodes: readonly string[],
) {
  if (
    ![serverId, datasetId, periodMappingId].every((id) => id.trim()) ||
    !facilityCodes.length ||
    facilityCodes.some((code) => !code.trim())
  )
    throw new Error('Incomplete DHIS2 synchronization scope');
  await client.post(
    '/execute',
    { facilityCodes: [...new Set(facilityCodes)] },
    { params: { serverId, datasetId, periodMappingId } },
  );
}
