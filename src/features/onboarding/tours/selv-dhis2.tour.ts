import type { Tour } from '@/features/onboarding/lib/types';
import { adminViewStep, ON_LIST, searchStep } from '@/features/onboarding/tours/list-steps';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

export const dhis2Tours: readonly Tour[] = [
  {
    id: 'dhis2-servers',
    routeIds: ['/(protected)/_protected/administration/dhis2'],
    steps: [
      searchStep,
      adminViewStep,
      {
        anchor: TOUR_ANCHORS.listCreate,
        title: 'onboarding.dhis2.servers.title',
        content: 'onboarding.dhis2.servers.content',
      },
    ],
  },
  {
    id: 'dhis2-datasets',
    routeIds: ['/(protected)/_protected/administration/dhis2_/$serverId'],
    steps: [
      {
        ...ON_LIST,
        title: 'onboarding.dhis2.datasets.title',
        content: 'onboarding.dhis2.datasets.content',
      },
      searchStep,
      adminViewStep,
    ],
  },
  {
    id: 'dhis2-elements',
    routeIds: ['/(protected)/_protected/administration/dhis2_/$serverId_/$datasetId'],
    steps: [
      {
        anchor: TOUR_ANCHORS.listCreate,
        title: 'onboarding.dhis2.elements.title',
        content: 'onboarding.dhis2.elements.content',
      },
      searchStep,
      adminViewStep,
    ],
  },
];
