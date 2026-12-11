import { queryOptions } from '@tanstack/react-query';
import { fetchCurrentRate, fetchExchangeRates } from '@/features/exchange-rates/api/api';
import { queryKeys } from '@/lib/key-factory';

export const currentRateOptions = () =>
  queryOptions({
    queryKey: [...queryKeys.exchangeRates.all, 'current'],
    queryFn: fetchCurrentRate,
  });
export const exchangeRatesOptions = () =>
  queryOptions({
    queryKey: queryKeys.exchangeRates.list(),
    queryFn: fetchExchangeRates,
  });
