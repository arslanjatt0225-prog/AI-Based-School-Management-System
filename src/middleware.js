import { NextResponse } from 'next/server';

const SAFE_SCHOOL_ID = /^[a-zA-Z0-9_-]{1,64}$/;

/**
 * Forwards sanitized tenant/portal PWA query context (`?schoolId=` or `?portal=main-admin`)
 * to Server Components (RootLayout) via internal request headers so the initial SSR HTML
 * emits the exact dynamic `<link rel="manifest" ... crossorigin="use-credentials">`,
 * apple-touch-icon, favicon, theme-color, and title on the very first byte.
 */
export function middleware(request) {
  const requestHeaders = new Headers(request.headers);
  // Always strip client-spoofed internal headers first
  requestHeaders.delete('x-schoolpro-school-id');
  requestHeaders.delete('x-schoolpro-portal');

  const { searchParams } = request.nextUrl;
  const portal = String(searchParams.get('portal') || '').trim().toLowerCase();
  const schoolId = String(searchParams.get('schoolId') || '').trim();

  if (portal === 'main-admin') {
    requestHeaders.set('x-schoolpro-portal', 'main-admin');
  } else if (schoolId && SAFE_SCHOOL_ID.test(schoolId)) {
    requestHeaders.set('x-schoolpro-school-id', schoolId);
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/'],
};
