import { client } from '@/integrations/axios';

export type ExchangeRate = { rate: number; validFrom: string; createdByName: string };

export async function fetchCurrentRate() {
  const response = await client.get<ExchangeRate>('/exchangeRates/current');
  return response.status === 204 ? null : response.data;
}

export async function fetchExchangeRates() {
  const { data } = await client.get<ExchangeRate[]>('/exchangeRates');
  return data;
}

export async function createExchangeRate(rate: number) {
  await client.post('/exchangeRates', { rate });
}
