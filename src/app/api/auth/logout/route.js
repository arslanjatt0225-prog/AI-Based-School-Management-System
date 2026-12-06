import { NextResponse } from 'next/server';
import { extractBearerToken, revokeSession, clearSessionCookie } from '@/lib/server/auth';

export async function POST(request) {
  try {
    const extracted = extractBearerToken(request);
    if (extracted?.token) {
      revokeSession(extracted.token);
    }
    const response = NextResponse.json({ success: true });
    return clearSessionCookie(response, request);
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Logout failed' }, { status: 500 });
  }
}
