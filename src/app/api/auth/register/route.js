import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      code: 'PUBLIC_REGISTRATION_DISABLED',
      error: 'Public registration is disabled. School accounts are created by the Main Admin after purchase.',
    },
    { status: 403 }
  );
}
