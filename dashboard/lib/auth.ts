import { createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'feedloop_session';
const secret = () => process.env.SESSION_SECRET || process.env.DASHBOARD_PASSWORD || '';

/** No password set: open in demo mode, locked otherwise (a public URL must not be an open control panel). */
export const authMode = (): 'open' | 'password' | 'unconfigured' =>
  process.env.DASHBOARD_PASSWORD ? 'password' : !process.env.SUPABASE_URL ? 'open' : 'unconfigured';

export function sign(value: string) {
  return createHmac('sha256', secret()).update(value).digest('hex');
}

export function sessionToken() {
  const exp = Date.now() + 30 * 86400_000;
  return `${exp}.${sign(`session:${exp}`)}`;
}

export function validSession(token: string | undefined) {
  if (authMode() === 'open') return true;
  if (authMode() === 'unconfigured' || !token) return false;
  const [exp, sig] = token.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const want = Buffer.from(sign(`session:${exp}`));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}

export function checkPassword(pw: string) {
  const want = Buffer.from(sign(`pw:${process.env.DASHBOARD_PASSWORD ?? ''}`));
  const got = Buffer.from(sign(`pw:${pw}`));
  return !!process.env.DASHBOARD_PASSWORD && timingSafeEqual(want, got);
}

/** OAuth state = channelId + signature, so callbacks can't be forged onto another channel. */
export const signState = (channelId: string) => `${channelId}.${sign(`oauth:${channelId}`).slice(0, 32)}`;
export function readState(state: string | null) {
  if (!state) return null;
  const i = state.lastIndexOf('.');
  const channelId = state.slice(0, i);
  return state.slice(i + 1) === sign(`oauth:${channelId}`).slice(0, 32) ? channelId : null;
}
