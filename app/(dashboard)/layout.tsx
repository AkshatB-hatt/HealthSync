import React from 'react';
import Sidebar from '@/components/layout/Sidebar';
import FooterModalWrapper from '@/components/layout/FooterModalWrapper';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';

/*
  FILE PURPOSE:
  Shared visual layout frame for all routes inside the dashboard route group.

  WHY IT EXISTS:
  It provides a central layout framework (Sidebar + Header) so that all dashboard views
  share navigation, styling rules, and margins without duplication.

  NEXT.JS ROLE:
  This is a Server Component.
*/
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  
  let userEmail = 'guest@healthsync.com';
  
  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      userEmail = payload.email;
    }
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-main)', color: 'var(--text-main)' }}>
      <Sidebar userEmail={userEmail} />
      <main className="flex-1 pt-20 px-4 md:px-8 pb-8 max-w-7xl mx-auto w-full animate-fade-in">
        {children}
      </main>
      <footer className="border-t flex flex-col items-center justify-center py-4 text-[10px] font-bold shrink-0" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}>
        <span>© 2026 HealthSync. All rights reserved.</span>
        <FooterModalWrapper />
      </footer>
    </div>
  );
}
