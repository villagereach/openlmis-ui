import { beforeEach, expect, it, vi } from 'vitest';
import { fetchDatasets, fetchServers, saveServer, syncDataset } from '@/features/dhis2/api/api';
import { client } from '@/integrations/axios';

vi.mock('@/integrations/axios', () => ({
  client: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));
beforeEach(() => vi.resetAllMocks());
it('drops credentials from every server list page and nested dataset DTO', async () => {
  vi.mocked(client.get)
    .mockResolvedValueOnce({
      data: { content: [{ id: 'one', name: 'One', password: 'secret' }], totalPages: 2 },
    })
    .mockResolvedValueOnce({
      data: { content: [{ id: 'two', name: 'Two', password: 'secret' }], totalPages: 2 },
    });
  expect(JSON.stringify(await fetchServers())).not.toContain('secret');
  expect(client.get).toHaveBeenNthCalledWith(2, '/serverConfiguration', {
    params: { page: 1, size: 100 },
  });
  vi.mocked(client.get).mockResolvedValueOnce({
    data: {
      content: [{ id: 'dataset', name: 'Data', serverDto: { password: 'secret' } }],
      totalPages: 1,
    },
  });
  expect(await fetchDatasets('one')).toEqual([
    {
      id: 'dataset',
      name: 'Data',
      dhisDatasetId: undefined,
      cronExpression: undefined,
      timeOffset: undefined,
    },
  ]);
});
it('preserves the freshly read stored password on a blank edit and sends replacements explicitly', async () => {
  const values = { name: 'Server', url: 'https://dhis.example', username: 'admin', password: '' };
  vi.mocked(client.get).mockResolvedValue({ data: { ...values, password: 'stored' } });
  await saveServer('server', values);
  expect(client.get).toHaveBeenCalledWith('/serverConfiguration/server');
  expect(client.put).toHaveBeenLastCalledWith('/serverConfiguration/server', {
    ...values,
    password: 'stored',
  });
  await saveServer('server', { ...values, password: 'replacement' });
  expect(client.put).toHaveBeenLastCalledWith('/serverConfiguration/server', {
    ...values,
    password: 'replacement',
  });
});
it('always scopes execution and refuses incomplete or empty requests before dispatch', async () => {
  await syncDataset('server', 'dataset', 'period', ['F1', 'F1', 'F2']);
  expect(client.post).toHaveBeenCalledWith(
    '/execute',
    { facilityCodes: ['F1', 'F2'] },
    { params: { serverId: 'server', datasetId: 'dataset', periodMappingId: 'period' } },
  );
  for (const [server, dataset, period, codes] of [
    ['', 'dataset', 'period', ['F1']],
    ['server', '', 'period', ['F1']],
    ['server', 'dataset', '', ['F1']],
    ['server', 'dataset', 'period', []],
    ['server', 'dataset', 'period', ['']],
  ] as const)
    await expect(syncDataset(server, dataset, period, codes)).rejects.toThrow();
  expect(client.post).toHaveBeenCalledTimes(1);
});
it('removes credential bodies from failed save errors before any diagnostic can log them', async () => {
  const { AxiosError, AxiosHeaders } = await import('axios');
  const error = new AxiosError('Refused', 'ERR_BAD_REQUEST');
  error.config = { data: '{"password":"secret"}', headers: new AxiosHeaders() };
  vi.mocked(client.post).mockRejectedValue(error);
  await expect(
    saveServer(undefined, {
      name: 'Server',
      url: 'https://dhis.example',
      username: 'admin',
      password: 'secret',
    }),
  ).rejects.toBe(error);
  expect(JSON.stringify(error)).not.toContain('secret');
});
