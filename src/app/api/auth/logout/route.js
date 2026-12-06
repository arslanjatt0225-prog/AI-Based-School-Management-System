import { NextResponse } from 'next/server';
import { extractBearerToken, revokeSession, clearSessionCookie } from '@/lib/server/auth';

export async function POST(request) {
  const extracted = extractBearerToken(request);
  if (extracted?.token) {
    revokeSession(extracted.token);
  }
  const response = NextResponse.json({ success: true, message: 'Signed out successfully.' });
  return clearSessionCookie(response, request);
}
