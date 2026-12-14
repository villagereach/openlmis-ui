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
  homeStockProvider,
  selvHomeStockAcceptance,
} from '@/features/stock-events/lib/home-stock-provider';
import { configuredEventReasonId } from '@/features/stock-events/lib/selv-event-policy';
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
let requests: string[];

beforeEach(() => {
  vi.stubEnv('VITE_DEFAULT_ISSUE_REASON_ID', 'configured');
  useLoginData
    .getState()
    .setLoginData({ referenceDataUserId: access.userId, username: 'owner', accessToken: 'token' });
  onlineManager.setOnline(true);
  requests = [];
  client.defaults.adapter = async (config) => {
    requests.push(config.url ?? '');
    const data =
      config.url === '/stockCardLineItemReasons/configured'
        ? reason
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
  expect(
    await provider.readScopeState(
      scope,
      selvHomeStockAcceptance(6, configuredEventReasonId('issue')),
    ),
  ).toBe('ready');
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
  expect(
    await provider.readScopeState(
      scope,
      selvHomeStockAcceptance(6, configuredEventReasonId('issue')),
    ),
  ).toBe('outdated');
});

it('keeps the bundle without the reason when the configured id is not found', async () => {
  const adapter = client.defaults.adapter as import('axios').AxiosAdapter;
  client.defaults.adapter = async (config) => {
    if (config.url === '/stockCardLineItemReasons/configured')
      throw new AxiosError('Not found', undefined, config, undefined, {
        data: {},
        status: 404,
        statusText: 'Not Found',
        headers: {},
        config,
      });
    return adapter(config);
  };
  const bundle = await fetchHomeStockBundle(filter);
  expect(bundle.configuredReasons).toEqual([]);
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

it.each(['timeout', 'server', 'invalid'])(
  'propagates a configured reason %s failure',
  async (kind) => {
    const adapter = client.defaults.adapter as import('axios').AxiosAdapter;
    const failure = new AxiosError(
      'Reason unavailable',
      kind === 'timeout' ? AxiosError.ECONNABORTED : undefined,
    );
    client.defaults.adapter = async (config) => {
      if (config.url === '/stockCardLineItemReasons/configured') {
        if (kind === 'invalid')
          return {
            data: { ...reason, id: 'wrong' },
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          };
        if (kind === 'server')
          failure.response = {
            data: {},
            status: 503,
            statusText: 'Unavailable',
            headers: {},
            config,
          };
        throw failure;
      }
      return adapter(config);
    };
    await expect(fetchHomeStockBundle(filter)).rejects.toThrow(
      kind === 'invalid' ? 'Configured stock reason not found' : 'Reason unavailable',
    );
  },
);

it('requires only the event kind configured reason for offline readiness', async () => {
  const bundle = await fetchHomeStockBundle(filter);
  vi.stubEnv('VITE_DEFAULT_RECEIVE_REASON_ID', 'receive-reason');
  await localTable(LOCAL_TABLES.offlineAccess).put(access);
  await localTable(LOCAL_TABLES.homeStockDownloads).put({ ...bundle, configuredReasons: [reason] });
  const provider = homeStockProvider();
  const [scope] = provider.tasks(access);
  expect(
    await provider.readScopeState(
      scope,
      selvHomeStockAcceptance(6, configuredEventReasonId('issue')),
    ),
  ).toBe('ready');
  expect(
    await provider.readScopeState(
      scope,
      selvHomeStockAcceptance(6, configuredEventReasonId('receive')),
    ),
  ).toBe('outdated');
  expect(
    await provider.readScopeState(
      scope,
      selvHomeStockAcceptance(4, configuredEventReasonId('adjustment')),
    ),
  ).toBe('ready');
  await localTable(LOCAL_TABLES.homeStockDownloads).put({
    ...bundle,
    configuredReasons: [{ ...reason, id: 'receive-reason' }],
  });
  expect(
    await provider.readScopeState(
      scope,
      selvHomeStockAcceptance(6, configuredEventReasonId('issue')),
    ),
  ).toBe('outdated');
  expect(
    await provider.readScopeState(
      scope,
      selvHomeStockAcceptance(6, configuredEventReasonId('receive')),
    ),
  ).toBe('ready');
});
