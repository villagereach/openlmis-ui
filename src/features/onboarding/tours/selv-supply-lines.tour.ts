import type { Tour } from '@/features/onboarding/lib/types';
import { adminListTour } from '@/features/onboarding/tours/admin-list.tour';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

export const supplyLinesTour: Tour = {
  ...adminListTour,
  id: 'supply-lines',
  routeIds: ['/(protected)/_protected/administration/supply-lines'],
  steps: adminListTour.steps.map((step) =>
    step.anchor === TOUR_ANCHORS.listRowActions
      ? {
          ...step,
          content: 'onboarding.supply-lines.actions',
          legend: step.legend?.filter(
            ({ label }) =>
              label === 'onboarding.admin-list.label.edit' ||
              label === 'onboarding.admin-list.label.view' ||
              label === 'onboarding.admin-list.label.delete',
          ),
        }
      : step,
  ),
};
