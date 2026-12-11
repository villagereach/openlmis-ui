import type { QueryClient } from '@tanstack/react-query';
import { ForbiddenError } from '@/features/auth/lib/access';
import {
  rolesOptions,
  userProgramsOptions,
  userRecordOptions,
} from '@/features/reference-data/api/queries';
import { requireOnline } from '@/lib/local-data';
import { RIGHTS } from '@/lib/rights';
import {
  assertSessionScope,
  getSessionScope,
  getSessionUserId,
  SessionEndedError,
} from '@/lib/session-scope';
import { supervisoryNodesWithRight } from '@/lib/supervisory-nodes';

export async function selvBatchAccess(client: QueryClient, program?: string) {
  requireOnline();
  const scope = getSessionScope();
  const userId = getSessionUserId();
  if (!userId) throw new SessionEndedError();
  const [user, roles, programs] = await Promise.all([
    client.ensureQueryData(userRecordOptions(userId)),
    client.ensureQueryData(rolesOptions()),
    client.ensureQueryData(userProgramsOptions(userId)),
  ]);
  assertSessionScope(scope);
  const nodes = supervisoryNodesWithRight(user, roles, RIGHTS.requisitionApprove, program);
  if (!nodes.length) throw new ForbiddenError(RIGHTS.requisitionApprove);
  return { nodes, programs };
}
