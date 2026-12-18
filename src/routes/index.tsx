import { createFileRoute, redirect } from '@tanstack/react-router';
import { getSetting } from '../state/settings';

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: getSetting('startupPage'), replace: true });
  },
});
