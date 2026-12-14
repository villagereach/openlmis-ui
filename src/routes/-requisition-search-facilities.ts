import { useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { permissionsOptions } from '@/features/auth/api/queries';
import { requisitionViewNodes } from '@/features/auth/lib/requisition-access';
import {
  minimalFacilitiesOptions,
  programsOptions,
  requisitionGroupOptions,
  rolesOptions,
  supervisoryNodesByIdsOptions,
  userProgramsOptions,
  userRecordOptions,
} from '@/features/reference-data/api/queries';
import type { RequisitionGroup } from '@/features/reference-data/lib/types';
import { useOfflineCopies } from '@/features/requisitions/hooks/use-offline-copies';
import {
  groupIdsOf,
  partnerNodeIds,
  type SearchFacility,
  searchFacilityOptions,
} from '@/features/requisitions/lib/search-facilities';
import { useOnline } from '@/lib/online';
import { programGrants } from '@/lib/permissions';
import { RIGHTS } from '@/lib/rights';

const combineGroups = (results: { data?: RequisitionGroup }[]) =>
  results.flatMap(({ data }) => data ?? []);

export function useSearchFacilities(userId: string) {
  const online = useOnline();
  const copies = useOfflineCopies();
  const [facilities, userPrograms] = useQueries({
    queries: [
      { ...minimalFacilitiesOptions(), enabled: online, throwOnError: online },
      { ...userProgramsOptions(userId), enabled: online, throwOnError: online },
    ],
  });
  const { data: permissions } = useQuery({
    ...permissionsOptions(userId),
    enabled: online,
    throwOnError: online,
  });
  const { data: user } = useQuery({
    ...userRecordOptions(userId),
    enabled: online,
    throwOnError: online,
  });
  const { data: roles } = useQuery({ ...rolesOptions(), enabled: online, throwOnError: online });
  const grants = useMemo(
    () => (permissions ? programGrants(permissions, RIGHTS.requisitionView) : []),
    [permissions],
  );
  const missingPrograms = grants.some(
    ({ programId }) => !userPrograms.data?.some(({ id }) => id === programId),
  );
  const fallback = useQueries({
    queries: [
      ...(missingPrograms ? [{ ...programsOptions(), enabled: online, throwOnError: online }] : []),
    ],
  });
  const nodeIds = user && roles ? requisitionViewNodes(user, roles) : [];
  const nodes = useQueries({
    queries: [
      ...(nodeIds.length
        ? [{ ...supervisoryNodesByIdsOptions(nodeIds), enabled: online, throwOnError: online }]
        : []),
    ],
  });
  const viewerNodes = nodes.flatMap(({ data }) => data ?? []);
  const partnerIds = partnerNodeIds(viewerNodes);
  const partners = useQueries({
    queries: [
      ...(partnerIds.length
        ? [{ ...supervisoryNodesByIdsOptions(partnerIds), enabled: online, throwOnError: online }]
        : []),
    ],
  });
  const groupIds = groupIdsOf(partners.flatMap(({ data }) => data ?? []));
  const groups = useQueries({
    queries: groupIds.map((id) => ({
      ...requisitionGroupOptions(id),
      enabled: online,
      throwOnError: online,
    })),
    combine: combineGroups,
  });
  const fallbackPrograms = fallback[0]?.data;
  const options = useMemo(() => {
    const programsById = new Map(
      [...(fallbackPrograms ?? []), ...(userPrograms.data ?? [])].map((program) => [
        program.id,
        program,
      ]),
    );
    return searchFacilityOptions(grants, facilities.data ?? [], [...programsById.values()], groups);
  }, [grants, facilities.data, userPrograms.data, fallbackPrograms, groups]);
  const savedOptions: SearchFacility[] = [];
  for (const copy of copies ?? []) {
    const summary = copy.summary ?? copy.single?.record;
    if (!summary) continue;
    let facility = savedOptions.find(({ id }) => id === summary.facility.id);
    if (!facility) {
      facility = {
        id: summary.facility.id,
        name: summary.facility.name ?? null,
        code: summary.facility.code ?? '',
        programs: [],
      };
      savedOptions.push(facility);
    }
    if (!facility.programs.some(({ id }) => id === summary.program.id))
      facility.programs.push({ id: summary.program.id, name: summary.program.name ?? null });
  }
  return {
    options: online
      ? options
      : [...options, ...savedOptions.filter((saved) => !options.some(({ id }) => id === saved.id))],
    pending: !online
      ? !copies
      : !facilities.data ||
        !userPrograms.data ||
        !permissions ||
        !user ||
        !roles ||
        nodes.some((result) => result.isPending) ||
        partners.some((result) => result.isPending) ||
        groups.length < groupIds.length,
  };
}
