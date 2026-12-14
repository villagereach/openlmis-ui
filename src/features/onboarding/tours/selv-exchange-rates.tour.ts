import type { Tour } from '@/features/onboarding/lib/types';
import { ON_LIST } from '@/features/onboarding/tours/list-steps';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

export const exchangeRatesTour: Tour = {
  id: 'exchange-rates',
  routeIds: ['/(protected)/_protected/administration/exchange-rates'],
  steps: [
    {
      anchor: TOUR_ANCHORS.exchangeRateCurrent,
      title: 'onboarding.exchange-rates.current.title',
      content: 'onboarding.exchange-rates.current.content',
    },
    {
      anchor: TOUR_ANCHORS.listCreate,
      title: 'onboarding.exchange-rates.new.title',
      content: 'onboarding.exchange-rates.new.content',
    },
    {
      ...ON_LIST,
      title: 'onboarding.exchange-rates.history.title',
      content: 'onboarding.exchange-rates.history.content',
    },
  ],
};
