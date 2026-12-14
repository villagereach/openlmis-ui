import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/(protected)/_protected/stock-management/unpack')({
  beforeLoad: () => {
    throw redirect({ to: '/home' });
  },
});
