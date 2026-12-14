import { QueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useLoginData } from '@/features/auth/store/login-data';
import { approveSelvSummary, fetchSelvDistrict } from '@/features/requisitions/api/selv-batch-api';
import { confirmBatchApproval } from '@/features/requisitions/lib/offline-copies';
import type { SelvRequisitionSummary } from '@/features/requisitions/lib/selv-batch-summary';
import { client } from '@/integrations/axios';
import { queryKeys } from '@/lib/key-factory';
import { SessionEndedError } from '@/lib/session-scope';

const security = vi.hoisted(() => ({ secure: false }));
vi.mock('@/lib/secure-context', () => ({
  get isSecureOrigin() {
    return security.secure;
  },
}));
vi.mock('@/features/requisitions/lib/offline-copies', () => ({
  beginCopy: vi.fn(async (id: string) => ({ id, generation: 1 })),
  confirmBatchApproval: vi.fn(async () => {}),
}));
vi.mock('@/lib/online', async (original) => ({
  ...(await original<typeof import('@/lib/online')>()),
  isOnline: () => true,
}));
const record = (id: string) => ({
  id,
  status: 'AUTHORIZED',
  modifiedDate: 'before',
  requisitionLineItems: [],
});
beforeEach(() => {
  security.secure = false;
  sessionStorage.clear();
  useLoginData
    .getState()
    .setLoginData({ referenceDataUserId: 'owner', username: 'owner', accessToken: 'token' });
});
afterEach(() => vi.restoreAllMocks());
it('deduplicates, chunks and combines partial approvals while removing confirmed rows from cached lists', async () => {
  const ids = Array.from({ length: 102 }, (_, index) => `r${index}`);
  vi.spyOn(client, 'get').mockImplementation(async (_url, config) => ({
    data: {
      requisitionDtos: String((config?.params as { id: string } | undefined)?.id)
        .split(',')
        .map(record),
    },
  }));
  const post = vi
    .spyOn(client, 'post')
    .mockResolvedValueOnce({ data: { requisitionDtos: ids.slice(0, 100).map(record) } })
    .mockRejectedValueOnce(
      new AxiosError('partial', '400', undefined, undefined, {
        status: 400,
        data: {
          requisitionDtos: [record('r100')],
          requisitionErrors: [{ requisitionId: 'r101', errorMessage: { message: 'Refused' } }],
        },
      } as never),
    );
  const queries = new QueryClient();
  const key = [...queryKeys.requisitions.all, 'approval', 'list'];
  queries.setQueryData(key, { content: ids.map((id) => ({ id })), totalElements: 102 });
  const result = await approveSelvSummary(queries, [...ids, ids[0]]);
  expect(post).toHaveBeenCalledTimes(2);
  expect(
    String((post.mock.calls[0][2]?.params as { id: string } | undefined)?.id).split(','),
  ).toHaveLength(100);
  expect(result.succeeded).toHaveLength(101);
  expect(result.failed.get('r101')).toBe('Refused');
  expect(queries.getQueryData(key)).toMatchObject({ content: [{ id: 'r101' }], totalElements: 1 });
});
it('refetches uncertain chunks and refuses to repeat an approval whose baseline has changed', async () => {
  const get = vi
    .spyOn(client, 'get')
    .mockResolvedValue({ data: { requisitionDtos: [record('r')] } });
  const post = vi.spyOn(client, 'post').mockRejectedValue(new AxiosError('Lost response'));
  const queries = new QueryClient();
  const first = await approveSelvSummary(queries, ['r']);
  expect(first.failed.get('r')).toBe('requisitions.batch.possibly-approved');
  expect(get).toHaveBeenCalledTimes(2);
  const unchanged = await approveSelvSummary(queries, ['r']);
  expect(unchanged.failed.get('r')).toBe('requisitions.batch.possibly-approved');
  expect(post).toHaveBeenCalledTimes(1);
  get.mockResolvedValue({
    data: { requisitionDtos: [{ ...record('r'), modifiedDate: 'after', status: 'AUTHORIZED' }] },
  });
  const second = await approveSelvSummary(queries, ['r']);
  expect(second.failed.get('r')).toBe('requisitions.batch.possibly-approved');
  expect(post).toHaveBeenCalledTimes(1);
});
it('reads all pages only for granted district nodes and intersects district membership', async () => {
  const summary = {
    program: { id: 'p' },
    processingPeriod: { id: 'period' },
    lineItems: [],
    districtRequisitionIds: { North: ['a', 'b'] },
    districtSupervisoryNodeIds: { North: ['allowed', 'other'] },
  } satisfies SelvRequisitionSummary;
  const get = vi
    .spyOn(client, 'get')
    .mockResolvedValueOnce({
      data: {
        content: [
          { id: 'a', program: { id: 'p' } },
          { id: 'outside', program: { id: 'p' } },
        ],
        totalPages: 2,
      },
    })
    .mockResolvedValueOnce({
      data: {
        content: [
          { id: 'a', program: { id: 'p' } },
          { id: 'b', program: { id: 'p' } },
        ],
        totalPages: 2,
      },
    });
  expect((await fetchSelvDistrict(summary, 'North', ['allowed'])).map((row) => row.id)).toEqual([
    'a',
    'b',
  ]);
  expect(get).toHaveBeenCalledTimes(2);
  expect(get.mock.calls[1][1]?.params).toMatchObject({
    supervisoryNode: 'allowed',
    page: 1,
    program: 'p',
    processingPeriod: 'period',
    requisitionStatus: ['AUTHORIZED', 'IN_APPROVAL'],
  });
});

it('refreshes simple approval acknowledgements before updating device copies', async () => {
  security.secure = true;
  const latest = { ...record('r'), status: 'IN_APPROVAL', modifiedDate: 'after' };
  vi.spyOn(client, 'get')
    .mockResolvedValueOnce({ data: { requisitionDtos: [record('r')] } })
    .mockResolvedValueOnce({ data: { requisitionDtos: [latest] } });
  vi.spyOn(client, 'post').mockResolvedValue({ data: { requisitionDtos: [{ id: 'r' }] } });
  const result = await approveSelvSummary(new QueryClient(), ['r']);
  expect(result.succeeded).toEqual(['r']);
  expect(confirmBatchApproval).toHaveBeenCalledWith({ id: 'r', generation: 1 }, latest);
  expect(result.copyFailure).toBe(false);
});

it.each(['APPROVED', 'IN_APPROVAL'])(
  'reconciles a lost approval response with status %s as success and removes its cached row',
  async (status) => {
    security.secure = true;
    const latest = { ...record('r'), status, modifiedDate: 'after' };
    vi.spyOn(client, 'get')
      .mockResolvedValueOnce({ data: { requisitionDtos: [record('r')] } })
      .mockResolvedValueOnce({ data: { requisitionDtos: [latest] } });
    const post = vi.spyOn(client, 'post').mockRejectedValue(new AxiosError('Lost response'));
    const queries = new QueryClient();
    const key = [...queryKeys.requisitions.all, 'approval', 'list'];
    queries.setQueryData(key, { content: [{ id: 'r' }], totalElements: 1 });
    const result = await approveSelvSummary(queries, ['r']);
    expect(result.succeeded).toEqual(['r']);
    expect(result.failed.size).toBe(0);
    expect(queries.getQueryData(key)).toMatchObject({ content: [], totalElements: 0 });
    expect(confirmBatchApproval).toHaveBeenCalledWith({ id: 'r', generation: 1 }, latest);
    expect(post).toHaveBeenCalledTimes(1);
  },
);

it('keeps an in-approval requisition edited elsewhere as possibly approved', async () => {
  const baseline = { ...record('r'), status: 'IN_APPROVAL' };
  vi.spyOn(client, 'get')
    .mockResolvedValueOnce({ data: { requisitionDtos: [baseline] } })
    .mockResolvedValueOnce({ data: { requisitionDtos: [{ ...baseline, modifiedDate: 'after' }] } });
  const post = vi.spyOn(client, 'post').mockRejectedValue(new AxiosError('Lost response'));
  const queries = new QueryClient();
  const key = [...queryKeys.requisitions.all, 'approval', 'list'];
  queries.setQueryData(key, { content: [{ id: 'r' }], totalElements: 1 });
  const result = await approveSelvSummary(queries, ['r']);
  expect(result.succeeded).toEqual([]);
  expect(result.failed.get('r')).toBe('requisitions.batch.possibly-approved');
  expect(queries.getQueryData(key)).toMatchObject({ content: [{ id: 'r' }] });
  expect(post).toHaveBeenCalledTimes(1);
});

it('keeps confirmed approvals when the next chunk baseline cannot be read', async () => {
  const ids = Array.from({ length: 101 }, (_, index) => `r${index}`);
  vi.spyOn(client, 'get')
    .mockResolvedValueOnce({ data: { requisitionDtos: ids.slice(0, 100).map(record) } })
    .mockRejectedValueOnce(new AxiosError('Baseline unavailable'));
  const post = vi.spyOn(client, 'post').mockResolvedValue({
    data: { requisitionDtos: ids.slice(0, 100).map(record) },
  });
  const result = await approveSelvSummary(new QueryClient(), ids);
  expect(result.succeeded).toEqual(ids.slice(0, 100));
  expect([...result.failed]).toEqual([['r100', 'requisitions.batch.save-failed']]);
  expect(post).toHaveBeenCalledTimes(1);
});

it.each(['ended', 'changed'])('aborts a baseline read when the session is %s', async (failure) => {
  vi.spyOn(client, 'get').mockImplementation(async () => {
    if (failure === 'changed') useLoginData.setState({ referenceDataUserId: 'other' });
    throw failure === 'ended' ? new SessionEndedError() : new Error('Read failed');
  });
  const post = vi.spyOn(client, 'post');
  await expect(approveSelvSummary(new QueryClient(), ['r'])).rejects.toBeInstanceOf(
    SessionEndedError,
  );
  expect(post).not.toHaveBeenCalled();
});
