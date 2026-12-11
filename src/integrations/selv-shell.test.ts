import { expect, it } from 'vitest';
import { tourForRoute } from '@/features/onboarding/lib/tours';
import { router } from '@/integrations/tanstack-router';
import { isNavParent, LIVE_NAV_GROUPS } from '@/lib/config';

it.each([
  '/administration/one-network-integration',
  '/stock-management/unpack',
  '/stock-management/unpack/$programId',
] as const)('redirects the retired page %s to Home without a loader or tour', (path) => {
  const route = router.routesByPath[path];
  const guard = route.options.beforeLoad as () => unknown;
  expect(guard).toThrow(
    expect.objectContaining({ options: expect.objectContaining({ to: '/home' }) }),
  );
  expect(route.options.loader).toBeUndefined();
  expect(tourForRoute(route.id)).toBeUndefined();
  const links = LIVE_NAV_GROUPS.flatMap((group) => group.items).flatMap((item) =>
    isNavParent(item) ? item.items : [item],
  );
  expect(links.map((link) => link.to)).not.toContain(path);
});
