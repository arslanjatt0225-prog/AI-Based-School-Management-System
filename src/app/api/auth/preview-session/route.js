import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      code: 'AUTHENTICATION_REQUIRED',
      error: 'Unauthenticated preview sessions are disabled. Please sign in with your account credentials.',
    },
    { status: 403 }
  );
}
