import { type QueryClient, queryOptions } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { fetchOrderablesByIdentities } from '@/features/reference-data/api/api';
import { approveBatchRequisitions, fetchBatchRequisitions } from '@/features/requisitions/api/api';
import { removeApprovedFromLists } from '@/features/requisitions/lib/approval-cache';
import { parseBatchResult } from '@/features/requisitions/lib/batch';
import {
  readBatchSessionMarker,
  writeBatchSessionMarker,
} from '@/features/requisitions/lib/batch-session-markers';
import { beginCopy, confirmBatchApproval } from '@/features/requisitions/lib/offline-copies';
import {
  type SelvRequisitionSummary,
  summarizeDistricts,
  summaryIdentities,
} from '@/features/requisitions/lib/selv-batch-summary';
import type { ApprovalListRow } from '@/features/requisitions/lib/types';
import { client } from '@/integrations/axios';
import i18n from '@/integrations/i18n';
import { apiErrorText } from '@/lib/api-error';
import { queryKeys } from '@/lib/key-factory';
import { requireOnline } from '@/lib/local-data';
import { reportApiError } from '@/lib/report-error';
import { isSecureOrigin } from '@/lib/secure-context';
import {
  assertSessionScope,
  getSessionScope,
  getSessionUserId,
  SessionEndedError,
} from '@/lib/session-scope';
import type { Page } from '@/lib/types';

export async function fetchSelvSummary(programId: string, processingPeriodId: string) {
  requireOnline();
  const { data } = await client.get<SelvRequisitionSummary>('/requisitionSummaries', {
    params: { programId, processingPeriodId },
  });
  return data;
}
export const selvSummaryOptions = (program: string, period: string) =>
  queryOptions({
    queryKey: [...queryKeys.requisitions.all, 'selv-summary', program, period],
    queryFn: async () => {
      const summary = await fetchSelvSummary(program, period);
      const products = await fetchOrderablesByIdentities(summaryIdentities(summary));
      return { summary, ...summarizeDistricts(summary, products) };
    },
  });
export async function fetchSelvDistrict(
  summary: SelvRequisitionSummary,
  district: string,
  approvedNodes: readonly string[],
) {
  requireOnline();
  const scope = getSessionScope();
  const wanted = new Set(summary.districtRequisitionIds[district] ?? []);
  const nodes = [...new Set(summary.districtSupervisoryNodeIds[district] ?? [])].filter((node) =>
    approvedNodes.includes(node),
  );
  const pages = await Promise.all(
    nodes.map(async (supervisoryNode) => {
      const rows: ApprovalListRow[] = [];
      for (let page = 0; ; page++) {
        const { data } = await client.get<Page<ApprovalListRow>>('/requisitions/search', {
          params: {
            program: summary.program.id,
            processingPeriod: summary.processingPeriod.id,
            supervisoryNode,
            requisitionStatus: ['AUTHORIZED', 'IN_APPROVAL'],
            page,
            size: 100,
            sort: ['id,asc'],
          },
          paramsSerializer: { indexes: null },
        });
        assertSessionScope(scope);
        rows.push(
          ...data.content.filter(
            (row) => wanted.has(row.id) && row.program?.id === summary.program.id,
          ),
        );
        if (page + 1 >= data.totalPages) break;
      }
      return rows;
    }),
  );
  return [...new Map(pages.flat().map((row) => [row.id, row])).values()];
}
export async function approveSelvSummary(queryClient: QueryClient, requested: readonly string[]) {
  requireOnline();
  const scope = getSessionScope();
  const user = getSessionUserId();
  if (!user) throw new SessionEndedError();
  const ids = [...new Set(requested)];
  const succeeded: string[] = [];
  let copyFailure = false;
  const failed = new Map<string, string>();
  try {
    for (let start = 0; start < ids.length; start += 100) {
      const chunk = ids.slice(start, start + 100);
      const baseline = await fetchBatchRequisitions(chunk);
      assertSessionScope(scope);
      const records = new Map(baseline.requisitionDtos?.map((record) => [record.id, record]));
      const retryable = chunk.filter((id) => {
        const marker = readBatchSessionMarker(user, id);
        const record = records.get(id);
        if (
          marker &&
          (!record ||
            record.modifiedDate !== marker.baselineModifiedDate ||
            record.status !== marker.baselineStatus)
        ) {
          failed.set(id, 'requisitions.batch.possibly-approved');
          return false;
        }
        if (!record || !['AUTHORIZED', 'IN_APPROVAL'].includes(record.status)) {
          failed.set(id, 'requisitions.batch.no-longer-awaiting');
          return false;
        }
        return true;
      });
      if (!retryable.length) continue;
      const leases = isSecureOrigin ? await Promise.all(retryable.map(beginCopy)) : [];
      assertSessionScope(scope);
      for (const id of retryable) {
        const record = records.get(id);
        if (record)
          writeBatchSessionMarker(user, id, {
            userId: user,
            requisitionId: id,
            attemptedAt: new Date().toISOString(),
            baselineModifiedDate: record.modifiedDate,
            baselineStatus: record.status,
          });
      }
      try {
        const response = await approveBatchRequisitions(retryable);
        assertSessionScope(scope);
        const result = parseBatchResult(response, retryable);
        succeeded.push(...result.succeeded);
        removeApprovedFromLists(queryClient, result.succeeded);
        for (const [id, reason] of result.failed)
          failed.set(id, reason || 'requisitions.batch.missing');
        const resolved = new Set([
          ...result.succeeded,
          ...(response.requisitionErrors ?? []).map((error) => error.requisitionId),
        ]);
        for (const id of resolved) writeBatchSessionMarker(user, id);
        if (leases.length && result.succeeded.length) {
          try {
            const latest = await fetchBatchRequisitions(result.succeeded);
            assertSessionScope(scope);
            for (const id of result.succeeded) {
              const record = latest.requisitionDtos?.find((item) => item.id === id);
              const lease = leases.find((item) => item.id === id);
              if (!record || !lease) throw new Error('Missing confirmed approval');
              await confirmBatchApproval(lease, record);
            }
          } catch (error) {
            assertSessionScope(scope);
            reportApiError(error);
            copyFailure = true;
          }
        }
      } catch (error) {
        assertSessionScope(scope);
        reportApiError(error);
        const uncertain = !isAxiosError(error) || !error.response || error.response.status >= 500;
        const reason = uncertain
          ? 'requisitions.batch.uncertain'
          : apiErrorText(error, 'error.description', i18n.t, { write: true });
        for (const id of retryable) {
          if (reason !== null) failed.set(id, reason);
          if (!uncertain) writeBatchSessionMarker(user, id);
        }
        if (uncertain) {
          try {
            await fetchBatchRequisitions(retryable);
          } catch (refreshError) {
            assertSessionScope(scope);
            reportApiError(refreshError);
          }
          assertSessionScope(scope);
        }
      }
    }
  } finally {
    void queryClient.invalidateQueries({ queryKey: queryKeys.requisitions.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.home.all });
  }
  return { succeeded, failed, copyFailure };
}
