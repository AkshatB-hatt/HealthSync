import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/*
  FILE PURPOSE:
  Next.js routing middleware route guard (`/middleware.ts`).

  WHY IT EXISTS:
  It provides page-level request interception to enforce session protection before pages
  are resolved and served. This prevents unauthenticated users from accessing the private dashboard views
  and automatically routes active sessions away from the public login/register pages.

  NEXT.JS ROLE:
  This runs at the Edge routing layer, intercepting incoming HTTP requests before they reach the App Router page bundle resolvers.

  DATA FLOW:
  Client Request -> Audits request.cookies ('auth_token')
             ↓
  ├── [No Token + Target is Protected (/dashboard)] -> Redirect to `/login`
  ├── [Has Token + Target is Public (/login)]       -> Redirect to `/dashboard`
  └── [Matches Session Rules]                       -> Resolve request (NextResponse.next())
*/

export function middleware(request: NextRequest) {
  const token = request.cookies.get('auth_token')?.value;
  const { pathname } = request.nextUrl;

  // 1. Guard private dashboard pages
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/profile-setup')) {
    if (!token) {
      const loginUrl = new URL('/login', request.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 2. Redirect logged-in users away from authentication views
  if (pathname === '/login' || pathname === '/register') {
    if (token) {
      const dashboardUrl = new URL('/dashboard', request.url);
      return NextResponse.redirect(dashboardUrl);
    }
  }

  return NextResponse.next();
}

// Next.js Route Matcher Configurations
export const config = {
  matcher: [
    '/dashboard/:path*',
    '/profile-setup',
    '/login',
    '/register'
  ]
};
