import { db } from './db.js';
import { sendAlerts } from './alerts.js';

/**
 * System health: anything that can break outside the code (expired logins, bad API keys, quota,
 * vault access, platform tokens, storage) reports here. The dashboard's landing page shows it.
 * Reports never throw.
 */
export type Health = 'ok' | 'warn' | 'error';
export async function report(key: string, area: string, status: Health, message: string, fix?: string, channelId?: string | null) {
  try {
    await db.from('system_checks').upsert({ key, area, status, message: message.slice(0, 600), fix: fix ?? null, channel_id: channelId ?? null, updated_at: new Date().toISOString() });
    alertSoon();
  } catch { /* health reporting must never break the pipeline */ }
}

// Telegram alerts go out within seconds of a check changing, not at the end of the run.
// Reports often come in bursts, so wait 3 s and send one message for the batch; never two checks at once.
let timer: NodeJS.Timeout | null = null;
let chain: Promise<unknown> = Promise.resolve();
function alertSoon() {
  if (timer) return;
  timer = setTimeout(() => { timer = null; chain = chain.then(() => sendAlerts()); }, 3000);
}
/** Wait for any alert that's about to go out (call before the process exits). */
export async function flushAlerts() {
  if (timer) { clearTimeout(timer); timer = null; chain = chain.then(() => sendAlerts()); }
  await chain;
}

/** Turn an error into a plain-language diagnosis. */
export function diagnose(msg: string): { status: Health; why: string; fix?: string } {
  const m = msg.toLowerCase();
  if (/unaudited_client_can_only_post_to_private_accounts/.test(m)) return { status: 'error', why: 'TikTok only lets unapproved apps post to private accounts', fix: 'Set the TikTok account to Private (TikTok → Settings → Privacy → Private account) until TikTok approves the app. Failed posts retry on the next run.' };
  if (/has not been used in project|it is disabled|accessnotconfigured|service_disabled/.test(m)) return { status: 'error', why: 'A Google API is switched off in the Cloud project', fix: 'Open the link in the message and click Enable in Google Cloud, then it clears on the next run.' };
  if (/invalid_grant|token has been expired or revoked|refresh token/.test(m)) return { status: 'error', why: 'Sign-in expired or was revoked' };
  if (/not signed in|invalid bearer|401|unauthori[sz]ed|invalid api key|incorrect api key|authentication/.test(m)) return { status: 'error', why: 'Login or key rejected (expired or wrong)' };
  if (/usage limit|rate limit|429|quota/.test(m)) return { status: 'warn', why: 'Hit a usage limit or quota; retrying on the next run' };
  if (/timed out|timeout|econnreset|enotfound|fetch failed|503|502/.test(m)) return { status: 'warn', why: 'Temporary network problem; retrying on the next run' };
  return { status: 'error', why: 'Unexpected error' };
}
