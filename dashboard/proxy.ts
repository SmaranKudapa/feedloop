import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE, validSession } from './lib/auth';

export function proxy(req: NextRequest) {
  if (validSession(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!tiktok|login|about|privacy|terms|api/tick|_next/static|_next/image|favicon.ico|icon.svg|icon-192.png|icon-512.png|apple-touch-icon|manifest.webmanifest).*)'],
};
