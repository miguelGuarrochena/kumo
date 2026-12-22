import { NextResponse } from 'next/server';
import { DEMO_COOKIE } from '@/lib/demo/mode';

export const dynamic = 'force-dynamic';

/** Entrada a la demo pública. Es el link para compartir (por ejemplo, en un portfolio). */
export const GET = (request: Request) => {
  const response = NextResponse.redirect(new URL('/dashboard', request.url));
  // Legible desde el browser: el cliente de Supabase también tiene que saber que es demo.
  response.cookies.set(DEMO_COOKIE, '1', {
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  return response;
};
