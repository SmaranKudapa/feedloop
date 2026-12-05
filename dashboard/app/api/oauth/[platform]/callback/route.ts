import { NextResponse, type NextRequest } from 'next/server';
import { readState } from '@/lib/auth';
import { db } from '@/lib/db';
import { exchange } from '@/lib/oauth';
import { PLATFORMS, type Platform } from '@/lib/types';

export async function GET(req: NextRequest, ctx: { params: Promise<{ platform: string }> }) {
  const { platform } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const channelId = readState(sp.get('state'));
  if (!channelId || !PLATFORMS.includes(platform as Platform)) return NextResponse.redirect(new URL('/?error=Invalid+connection+link', req.url));
  const back = new URL(`/channels/${channelId}/accounts`, req.url);
  const code = sp.get('code');
  if (!code) {
    back.searchParams.set('error', sp.get('error_description') || sp.get('error') || 'Connection was cancelled');
    return NextResponse.redirect(back);
  }
  try {
    const acct = await exchange(platform as Platform, code);
    const { error } = await db().from('platform_accounts').upsert({ channel_id: channelId, platform, ...acct, enabled: true }, { onConflict: 'channel_id,platform' });
    if (error) throw new Error(error.message);
    back.searchParams.set('connected', platform);
  } catch (e) {
    back.searchParams.set('error', `${platform}: ${e instanceof Error ? e.message : 'connection failed'}`);
  }
  return NextResponse.redirect(back);
}
