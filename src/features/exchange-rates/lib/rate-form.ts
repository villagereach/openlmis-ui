import { z } from 'zod';
import { decimalText, toDecimal } from '@/lib/decimal';

export const rateFormSchema = z.object({
  rate: decimalText(
    {
      invalid: 'exchange-rates.invalid',
      tooLarge: 'exchange-rates.invalid',
      tooPrecise: 'exchange-rates.invalid',
    },
    { maxDecimals: 6 },
  ).refine((value) => {
    const rate = toDecimal(value);
    return rate !== null && rate > 0 && rate <= 999999.999999;
  }, 'exchange-rates.invalid'),
});
