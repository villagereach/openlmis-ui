import { z } from 'zod';
import { tableSearchSchema } from '@/lib/table-search';

export const ratesSearchSchema = tableSearchSchema(['validFrom']).extend({
  rate: z.literal('new').optional().catch(undefined),
});
export type RateSearch = z.infer<typeof ratesSearchSchema>;
