'use client';

import { ErrorRecovery } from '@/components/stale-deploy';

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#121410', minHeight: '100vh' }}>
        <ErrorRecovery error={error} retry={retry} />
      </body>
    </html>
  );
}
