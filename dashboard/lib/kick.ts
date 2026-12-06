import 'server-only';

/**
 * Starts the worker right away (GitHub Actions workflow_dispatch) instead of waiting for the hourly
 * run. Needs GITHUB_TOKEN on the dashboard: a fine-grained token for this repo with
 * Actions: read and write (+ Contents: read and write if you also want vault notes from the dashboard).
 * Returns false when no token is set, so callers can say "within the hour" instead.
 */
export async function kickWorker(): Promise<boolean> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) return false;
  const repo = process.env.GITHUB_REPO || 'SmaranKudapa/feedloop';
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/worker.yml/dispatches`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: JSON.stringify({ ref: process.env.GITHUB_BRANCH || 'main' }),
    });
    return res.status === 204;
  } catch {
    return false;
  }
}

/** Same rule as the worker: one time per video; missing times go in the biggest gaps between 08:00 and 23:00. */
export function fillTimes(times: string[], perDay: number): string[] {
  const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
  const fmt = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const mins = [...new Set(times.map(toMin))].sort((a, b) => a - b);
  while (mins.length < Math.max(1, perDay)) {
    const pts = [480, ...mins.filter((m) => m >= 480 && m <= 1380), 1380];
    let best = 0, at = 720;
    for (let i = 0; i < pts.length - 1; i++) if (pts[i + 1] - pts[i] > best) { best = pts[i + 1] - pts[i]; at = Math.round((pts[i] + pts[i + 1]) / 2 / 15) * 15; }
    if (mins.includes(at)) at += 15;
    mins.push(at); mins.sort((a, b) => a - b);
  }
  return mins.map(fmt);
}
