import { onlineManager, QueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useLoginData } from '@/features/auth/store/login-data';
import {
  eventValidReasonsOptions,
  receiveApprovedProductsOptions,
} from '@/features/stock-events/api/queries';
import { fetchHomeStockBundle } from '@/features/stock-events/lib/home-stock-bundle';
import {
  HOME_STOCK_ACCEPTANCE,
  homeStockProvider,
} from '@/features/stock-events/lib/home-stock-provider';
import { client } from '@/integrations/axios';
import { LOCAL_TABLES, localTable } from '@/integrations/local-db';
import { offlineAccessFixture } from '@/test-utils/offline-access';

const originalAdapter = client.defaults.adapter;
const filter = { facilityId: 'home', programId: 'p', facilityTypeId: 'type', scanning: false };
const reason = {
  id: 'configured',
  name: 'SELV Issue',
  reasonCategory: 'TRANSFER',
  reasonType: 'DEBIT',
  isFreeTextAllowed: false,
  tags: [],
};
const access = offlineAccessFixture({ userId: 'configured-owner' });
let reasonReadable = true;
let requests: string[];

beforeEach(() => {
  vi.stubEnv('VITE_DEFAULT_ISSUE_REASON_ID', 'configured');
  useLoginData
    .getState()
    .setLoginData({ referenceDataUserId: access.userId, username: 'owner', accessToken: 'token' });
  onlineManager.setOnline(true);
  reasonReadable = true;
  requests = [];
  client.defaults.adapter = async (config) => {
    requests.push(config.url ?? '');
    const data =
      config.url === '/stockCardLineItemReasons/configured'
        ? reasonReadable
          ? reason
          : { ...reason, id: 'wrong' }
        : config.url === '/validReasons'
          ? []
          : { content: [], totalPages: 1 };
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
});

afterEach(async () => {
  client.defaults.adapter = originalAdapter;
  onlineManager.setOnline(true);
  await localTable(LOCAL_TABLES.homeStockDownloads).clear();
  await localTable(LOCAL_TABLES.offlineAccess).clear();
  vi.unstubAllEnvs();
  useLoginData.getState().clearLoginData();
});

it('stores an unassigned configured reason and requires it before opening offline', async () => {
  const bundle = await fetchHomeStockBundle(filter);
  expect(requests).toContain('/stockCardLineItemReasons/configured');
  expect(bundle.reasons).toEqual([]);
  expect(bundle.configuredReasons).toEqual([reason]);
  await localTable(LOCAL_TABLES.offlineAccess).put(access);
  await localTable(LOCAL_TABLES.homeStockDownloads).put(bundle);
  const provider = homeStockProvider();
  const [scope] = provider.tasks(access);
  expect(await provider.readScopeState(scope, HOME_STOCK_ACCEPTANCE[6])).toBe('ready');
  onlineManager.setOnline(false);
  const queryClient = new QueryClient();
  const options = eventValidReasonsOptions(
    { program: 'p', facilityType: 'type' },
    filter,
    'configured',
  );
  expect(await queryClient.fetchQuery(options)).toMatchObject([
    { reason: { id: 'configured', isFreeTextAllowed: true } },
  ]);
  queryClient.clear();
  await localTable(LOCAL_TABLES.homeStockDownloads).put({ ...bundle, configuredReasons: [] });
  expect(await provider.readScopeState(scope, HOME_STOCK_ACCEPTANCE[6])).toBe('outdated');
});

it('does not publish a bundle when the configured id cannot be read', async () => {
  reasonReadable = false;
  await expect(fetchHomeStockBundle(filter)).rejects.toThrow('Configured stock reason not found');
  expect(await localTable(LOCAL_TABLES.homeStockDownloads).count()).toBe(0);
});

it('keeps supervised Receive reads on the server when a request fails', async () => {
  const failure = new AxiosError('Connection failed', AxiosError.ERR_NETWORK);
  client.defaults.adapter = async () => {
    throw failure;
  };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const options = receiveApprovedProductsOptions(queryClient, filter, '', 0, {
    stock: filter,
    online: true,
    allowDevice: false,
  });
  await expect(queryClient.fetchQuery(options)).rejects.toBe(failure);
  queryClient.clear();
});
