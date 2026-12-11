import { onlineManager, QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { permissionsOptions } from '@/features/auth/api/queries';
import { ForbiddenError } from '@/features/auth/lib/access';
import { useLoginData } from '@/features/auth/store/login-data';
import { fetchFacility, fetchValidReasons } from '@/features/reference-data/api/api';
import {
  facilityOptions,
  homeFacilityOptions,
  userProgramsOptions,
  userRecordOptions,
} from '@/features/reference-data/api/queries';
import { LOCAL_TABLES, localTable } from '@/integrations/local-db';
import { LocalDataUnavailableError } from '@/lib/local-data';
import { parsePermissions } from '@/lib/permissions';
import { loadStockEventEditor } from '@/routes/(protected)/-stock-event-editor';
import { offlineAccessFixture } from '@/test-utils/offline-access';

vi.mock('@/features/reference-data/api/api', async (original) => ({
  ...(await original<typeof import('@/features/reference-data/api/api')>()),
  fetchFacility: vi.fn(),
  fetchValidReasons: vi.fn(async () => []),
}));

vi.mock('@/features/stock-events/api/api', async (original) => ({
  ...(await original<typeof import('@/features/stock-events/api/api')>()),
  fetchEventStockCards: vi.fn(async () => []),
}));

const route = { options: { staticData: { rights: ['STOCK_ADJUST'] } } };
const access = offlineAccessFixture({ rights: ['STOCK_ADJUST|other|p'] });
const home = access.homeFacility;
if (!home) throw new Error('Missing fixture home');
let client: QueryClient;

beforeEach(() => {
  onlineManager.setOnline(true);
  useLoginData
    .getState()
    .setLoginData({ referenceDataUserId: access.userId, username: 'owner', accessToken: 'token' });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(
    permissionsOptions(access.userId).queryKey,
    parsePermissions(access.permissionStrings),
  );
  client.setQueryData(userRecordOptions(access.userId).queryKey, access.user);
  client.setQueryData(userProgramsOptions(access.userId).queryKey, access.programs);
  client.setQueryData(homeFacilityOptions('home').queryKey, home);
});

afterEach(async () => {
  await client.cancelQueries();
  client.clear();
  onlineManager.setOnline(true);
  await localTable(LOCAL_TABLES.offlineAccess).clear();
  useLoginData.getState().clearLoginData();
});

it('rereads the supervised facility and uses its current type for reasons', async () => {
  const stale = { ...home, id: 'other' };
  client.setQueryData(facilityOptions('other').queryKey, stale);
  vi.mocked(fetchFacility).mockResolvedValue({
    ...stale,
    type: { id: 'current-type', code: 'C', name: 'Current' },
  });
  client.setQueryData(
    permissionsOptions(access.userId).queryKey,
    parsePermissions([...access.permissionStrings, 'STOCK_CARDS_VIEW|other|p']),
  );
  const data = await loadStockEventEditor(client, route, 'p', 'adjustment', 'other');
  expect(data.homePair).toBe(false);
  expect(data.homeFacility.type.id).toBe('current-type');
  expect(fetchFacility).toHaveBeenCalledWith('other');
  expect(fetchValidReasons).toHaveBeenCalledWith({ program: 'p', facilityType: 'current-type' });
});

it('refuses a pair without its exact grant before reading the facility', async () => {
  await expect(
    loadStockEventEditor(client, route, 'other-program', 'adjustment', 'other'),
  ).rejects.toBeInstanceOf(ForbiddenError);
  expect(fetchFacility).not.toHaveBeenCalled();
});

it('rejects a supervised pair offline even with cached facility data', async () => {
  await localTable(LOCAL_TABLES.offlineAccess).put(access);
  onlineManager.setOnline(false);
  client.setQueryData(facilityOptions('other').queryKey, { ...home, id: 'other' });
  await expect(
    loadStockEventEditor(client, route, 'p', 'adjustment', 'other'),
  ).rejects.toBeInstanceOf(LocalDataUnavailableError);
  expect(fetchFacility).not.toHaveBeenCalled();
});
