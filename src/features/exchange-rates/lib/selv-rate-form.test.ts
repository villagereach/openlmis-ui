import { describe, expect, it } from 'vitest';
import { rateFormSchema } from '@/features/exchange-rates/lib/rate-form';

describe('SELV exchange rate bounds', () => {
  it('accepts positive rates with six decimals and rejects invalid precision and bounds', () => {
    for (const rate of ['0.000001', '999999.999999', '64,25']) {
      expect(rateFormSchema.safeParse({ rate }).success).toBe(true);
    }
    for (const rate of ['', '0', '-1', '1000000', '1.0000001', '1,234']) {
      expect(rateFormSchema.safeParse({ rate }).success).toBe(false);
    }
  });
});
