import type { QueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { approveBatchRequisitions, fetchBatchRequisitions } from '@/features/requisitions/api/api';
import { removeApprovedFromLists } from '@/features/requisitions/lib/approval-cache';
import { parseBatchResult } from '@/features/requisitions/lib/batch';
import {
  readBatchSessionMarker,
  writeBatchSessionMarker,
} from '@/features/requisitions/lib/batch-session-markers';
import { beginCopy, confirmBatchApproval } from '@/features/requisitions/lib/offline-copies';
import type { SelvRequisitionSummary } from '@/features/requisitions/lib/selv-batch-summary';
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
type BatchRecord = NonNullable<
  Awaited<ReturnType<typeof fetchBatchRequisitions>>['requisitionDtos']
>[number];
const confirmsApproval = (record: BatchRecord | undefined, modifiedDate?: string) =>
  !!record &&
  (['APPROVED', 'RELEASED', 'RELEASED_WITHOUT_ORDER'].includes(record.status) ||
    (record.status === 'IN_APPROVAL' && record.modifiedDate !== modifiedDate));

export async function approveSelvSummary(queryClient: QueryClient, requested: readonly string[]) {
  requireOnline();
  const scope = getSessionScope();
  const user = getSessionUserId();
  if (!user) throw new SessionEndedError();
  const ids = [...new Set(requested)];
  const succeeded: string[] = [];
  let copyFailure = false;
  const failed = new Map<string, string>();
  const confirm = async (
    confirmed: string[],
    leases: Awaited<ReturnType<typeof beginCopy>>[],
    latest?: Awaited<ReturnType<typeof fetchBatchRequisitions>>,
  ) => {
    succeeded.push(...confirmed);
    removeApprovedFromLists(queryClient, confirmed);
    for (const id of confirmed) {
      failed.delete(id);
      writeBatchSessionMarker(user, id);
    }
    if (!leases.length || !confirmed.length) return;
    try {
      const refreshed = latest ?? (await fetchBatchRequisitions(confirmed));
      assertSessionScope(scope);
      for (const id of confirmed) {
        const record = refreshed.requisitionDtos?.find((item) => item.id === id);
        const lease = leases.find((item) => item.id === id);
        if (!record || !lease) throw new Error('Missing confirmed approval');
        await confirmBatchApproval(lease, record);
      }
    } catch (error) {
      assertSessionScope(scope);
      reportApiError(error);
      copyFailure = true;
    }
  };
  try {
    for (let start = 0; start < ids.length; start += 100) {
      const chunk = ids.slice(start, start + 100);
      let baseline: Awaited<ReturnType<typeof fetchBatchRequisitions>>;
      try {
        baseline = await fetchBatchRequisitions(chunk);
      } catch (error) {
        assertSessionScope(scope);
        if (error instanceof SessionEndedError) throw error;
        reportApiError(error);
        for (const id of chunk) failed.set(id, 'requisitions.batch.save-failed');
        continue;
      }
      assertSessionScope(scope);
      const records = new Map(baseline.requisitionDtos?.map((record) => [record.id, record]));
      const reconciled = chunk.filter((id) => {
        const marker = readBatchSessionMarker(user, id);
        return marker && confirmsApproval(records.get(id), marker.baselineModifiedDate);
      });
      if (reconciled.length)
        await confirm(
          reconciled,
          isSecureOrigin ? await Promise.all(reconciled.map(beginCopy)) : [],
          baseline,
        );
      const retryable = chunk.filter((id) => {
        if (reconciled.includes(id)) return false;
        const marker = readBatchSessionMarker(user, id);
        const record = records.get(id);
        if (marker) {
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
        await confirm(result.succeeded, leases);
        for (const [id, reason] of result.failed)
          failed.set(id, reason || 'requisitions.batch.missing');
        const resolved = new Set([
          ...result.succeeded,
          ...(response.requisitionErrors ?? []).map((error) => error.requisitionId),
        ]);
        for (const id of resolved) writeBatchSessionMarker(user, id);
      } catch (error) {
        assertSessionScope(scope);
        reportApiError(error);
        const uncertain = !isAxiosError(error) || !error.response || error.response.status >= 500;
        const reason = uncertain
          ? 'requisitions.batch.possibly-approved'
          : apiErrorText(error, 'error.description', i18n.t, { write: true });
        for (const id of retryable) {
          if (reason !== null) failed.set(id, reason);
          if (!uncertain) writeBatchSessionMarker(user, id);
        }
        if (uncertain) {
          try {
            const latest = await fetchBatchRequisitions(retryable);
            assertSessionScope(scope);
            const confirmed = retryable.filter((id) =>
              confirmsApproval(
                latest.requisitionDtos?.find((record) => record.id === id),
                records.get(id)?.modifiedDate,
              ),
            );
            await confirm(confirmed, leases, latest);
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
