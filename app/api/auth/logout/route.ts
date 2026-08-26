import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

/*
  FILE PURPOSE:
  Route Handler for clearing sessions (POST /api/auth/logout).

  WHY IT EXISTS:
  Exposes the logout API endpoint. It instructs the browser to immediately expire
  and clear the HTTP-Only secure cookie (`auth_token`).

  NEXT.JS ROLE:
  This is a Route Handler.
*/

export async function POST() {
  const cookieStore = await cookies();
  // Clear the cookie by setting it to empty and expiring it immediately
  cookieStore.set('auth_token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    expires: new Date(0),
    path: '/'
  });

  return NextResponse.json({
    message: 'Logged out successfully',
    success: true
  });
}
