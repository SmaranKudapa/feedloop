'use client';

import { useEffect, useState } from 'react';

// Vercel skew protection needs a paid plan, so after a deploy an open tab can still be running the
// old build: its Server Action IDs and JS chunks no longer exist, and the next click fails with
// "This page couldn't load". A hard reload picks up the new build, so we do that automatically,
// at most once per 20 seconds so a real bug can't cause a reload loop.

const KEY = 'feedloop:auto-reload-at';
const WINDOW_MS = 20_000;

const STALE_PATTERNS = [
  /failed to find server action/i,
  /server action .* was not found/i,
  /chunkloaderror/i,
  /loading (css )?chunk .* failed/i,
  /failed to fetch dynamically imported module/i,
  /importing a module script failed/i,
];

function looksStale(reason: unknown): boolean {
  if (reason == null) return false;
  const text = reason instanceof Error ? `${reason.name} ${reason.message}` : String(reason);
  return STALE_PATTERNS.some((p) => p.test(text));
}

/** Hard-reloads the page unless we already did so in the last 20 seconds. Returns true if reloading. */
export function reloadOnce(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < WINDOW_MS) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // sessionStorage unavailable: still reload once; the guard just can't persist.
  }
  window.location.reload();
  return true;
}

/** Mounted in the root layout: reloads when a stale-build error escapes to the window. */
export function StaleDeployGuard() {
  useEffect(() => {
    const onRejection = (e: PromiseRejectionEvent) => {
      if (looksStale(e.reason)) reloadOnce();
    };
    const onError = (e: ErrorEvent) => {
      if (looksStale(e.error ?? e.message)) reloadOnce();
    };
    window.addEventListener('unhandledrejection', onRejection);
    window.addEventListener('error', onError);
    return () => {
      window.removeEventListener('unhandledrejection', onRejection);
      window.removeEventListener('error', onError);
    };
  }, []);
  return null;
}

/** Error-boundary body: reloads straight away; only shows a message if a reload just failed to help. */
export function ErrorRecovery({ error, retry }: { error: unknown; retry: () => void }) {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    console.error(error);
    if (!reloadOnce()) setStuck(true);
  }, [error]);

  if (!stuck) {
    return <p style={{ padding: 24, color: '#a3a898', font: '14px system-ui, sans-serif' }}>Updating to the latest version…</p>;
  }
  return (
    <div style={{ padding: 24, font: '14px system-ui, sans-serif', color: '#eceee6' }}>
      <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>This page couldn&apos;t load</h2>
      <p style={{ margin: '0 0 16px', color: '#a3a898' }}>Something went wrong. Try again, or reload the page.</p>
      <button className="btn" onClick={() => retry()} style={{ marginRight: 8 }}>Try again</button>
      <button className="btn" onClick={() => window.location.reload()}>Reload</button>
    </div>
  );
}
