import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/(protected)/_protected/stock-management/unpack_/$programId')(
  {
    beforeLoad: () => {
      throw redirect({ to: '/home' });
    },
  },
);
