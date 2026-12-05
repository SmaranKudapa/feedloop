import { NextResponse, type NextRequest } from 'next/server';
import { signState } from '@/lib/auth';
import { isDemo } from '@/lib/db';
import { authorizeUrl, configured } from '@/lib/oauth';
import { PLATFORMS, type Platform } from '@/lib/types';

export async function GET(req: NextRequest, ctx: { params: Promise<{ platform: string }> }) {
  const { platform } = await ctx.params;
  const channel = req.nextUrl.searchParams.get('channel');
  const back = new URL(`/channels/${channel}/accounts`, req.url);
  if (!PLATFORMS.includes(platform as Platform) || !channel) return NextResponse.redirect(new URL('/', req.url));
  if (isDemo || !configured(platform as Platform)) {
    back.searchParams.set('error', isDemo ? 'Demo mode: connect Supabase first, then platforms.' : `Add the ${platform} app keys to the dashboard env first (see README).`);
    return NextResponse.redirect(back);
  }
  return NextResponse.redirect(authorizeUrl(platform as Platform, signState(channel)));
}
