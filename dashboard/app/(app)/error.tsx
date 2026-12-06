'use client';

import { ErrorRecovery } from '@/components/stale-deploy';

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorRecovery error={error} retry={retry} />;
}
