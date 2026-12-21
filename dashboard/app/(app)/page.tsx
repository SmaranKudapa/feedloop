import { Suspense } from 'react';
import { logout } from '@/app/actions';
import { authMode } from '@/lib/auth';
import { AlertsForm } from '@/components/alerts-form';
import { ChannelCards } from '@/components/channel-frame';
import { LiveRefresh } from '@/components/client';
import { Icon } from '@/components/icons';
import { TimezoneForm } from '@/components/timezone-form';
import { Fold } from '@/components/ui';
import { getAlerts, getTimezone, ZONES } from '@/lib/settings';

async function Settings() {
  const [tz, alerts] = await Promise.all([getTimezone(), getAlerts()]);
  return (
    <Fold title="Dashboard settings" icon="settings">
      <TimezoneForm current={tz} zones={ZONES} />
      <AlertsForm telegram={alerts.telegram} />
      {authMode() === 'password' && <form action={logout}><button className="btn"><Icon name="logout" size={17} />Sign out</button></form>}
    </Fold>
  );
}

export default function Home() {
  return (
    <div className="page stack">
      <h1 className="sr-only">Your channels</h1>
      <LiveRefresh every={30_000} />
      <ChannelCards />
      <Suspense fallback={null}><Settings /></Suspense>
    </div>
  );
}
