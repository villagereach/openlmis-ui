import { z } from 'zod';
import { tableSearchSchema, textFilterSchema } from '@/lib/table-search';

export const dhisSearchSchema = tableSearchSchema([
  'name',
  'url',
  'username',
  'dhisDatasetId',
  'cronExpression',
  'source',
  'indicator',
  'orderable',
  'element',
]).extend({
  name: textFilterSchema,
  dialog: z.string().optional().catch(undefined),
  remove: z.string().optional().catch(undefined),
});
export type DhisSearch = z.infer<typeof dhisSearchSchema>;
export const CLOSED_DHIS_DIALOGS = { dialog: undefined, remove: undefined };
export const DEFAULT_DHIS_SORT = { id: 'name', desc: false };
