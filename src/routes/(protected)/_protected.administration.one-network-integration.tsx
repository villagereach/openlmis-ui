import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute(
  '/(protected)/_protected/administration/one-network-integration',
)({
  beforeLoad: () => {
    throw redirect({ to: '/home' });
  },
});
