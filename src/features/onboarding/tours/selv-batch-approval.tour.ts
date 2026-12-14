import type { Tour } from '@/features/onboarding/lib/types';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

export const selvBatchApprovalTours: readonly Tour[] = [
  {
    id: 'selv-batch-approval',
    routeIds: ['/(protected)/_protected/requisitions/batch-approval-list'],
    steps: [
      {
        anchor: TOUR_ANCHORS.selvBatchPicker,
        title: 'onboarding.selv-batch.picker.title',
        content: 'onboarding.selv-batch.picker.content',
      },
      {
        anchor: TOUR_ANCHORS.selvBatchSummary,
        title: 'onboarding.selv-batch.summary.title',
        content: 'onboarding.selv-batch.summary.content',
      },
      {
        anchor: TOUR_ANCHORS.selvBatchApprove,
        title: 'onboarding.selv-batch.approve.title',
        content: 'onboarding.selv-batch.approve.content',
      },
    ],
  },
  {
    id: 'selv-district-approval',
    routeIds: ['/(protected)/_protected/requisitions/selv-approval-list'],
    steps: [
      {
        anchor: TOUR_ANCHORS.listTable,
        title: 'onboarding.selv-batch.district.title',
        content: 'onboarding.selv-batch.district.content',
      },
      {
        anchor: TOUR_ANCHORS.listSelect,
        title: 'onboarding.selv-batch.selection.title',
        content: 'onboarding.selv-batch.selection.content',
      },
    ],
  },
];
