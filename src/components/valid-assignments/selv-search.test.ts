import { expect, it } from 'vitest';
import {
  assignmentFilterKey,
  assignmentsSearchSchema,
  hasAssignmentFilters,
  isHalfFiltered,
  toAssignmentsQuery,
} from '@/components/valid-assignments/search';

it('applies a geographic zone without requiring a facility or program', () => {
  const geographicZoneId = '13037147-1769-4735-90a7-b9b310d128b8';
  const search = assignmentsSearchSchema.parse({ geographicZoneId });
  expect(toAssignmentsQuery(search)).toHaveProperty('geographicZoneId', geographicZoneId);
  expect(hasAssignmentFilters(search)).toBe(true);
  expect(isHalfFiltered(search)).toBe(false);
  expect(assignmentFilterKey(search)).not.toBe(assignmentFilterKey({}));
});
