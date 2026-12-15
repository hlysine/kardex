import { createFileRoute, redirect } from '@tanstack/react-router';
import { settingsStore } from '../components/SettingsContext';

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: settingsStore.get('startupPage'), replace: true });
  },
});
