// Helper de Supabase para Next.js middleware.
// Refresca tokens y propaga cookies. Llamado desde middleware.ts en raíz.

import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from './database.types';
import { DEMO_COOKIE, isApiAllowedInDemo } from '@/lib/demo/mode';

type CookieToSet = { name: string; value: string; options?: CookieOptions };

export async function updateSession(request: NextRequest) {
  if (!request.cookies.has(DEMO_COOKIE)) return updateRealSession(request);

  const { pathname } = request.nextUrl;

  // Entrar con una cuenta real (o aceptar una invitación) termina la demo.
  if (pathname.startsWith('/auth') || pathname.startsWith('/accept-invite')) {
    request.cookies.delete(DEMO_COOKIE);
    const response = await updateRealSession(request);
    response.cookies.delete(DEMO_COOKIE);
    return response;
  }

  if (pathname.startsWith('/admin')) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // La demo no puede llegar a servicios reales (IA, emails, pagos, push).
  if (pathname.startsWith('/api/') && !isApiAllowedInDemo(pathname)) {
    return request.headers.get('sec-fetch-mode') === 'navigate'
      ? NextResponse.redirect(new URL('/dashboard', request.url))
      : NextResponse.json({ error: 'Demo' }, { status: 403 });
  }

  return NextResponse.next({ request });
}

async function updateRealSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const url = request.nextUrl.clone();
  const isPublic =
    url.pathname.startsWith('/auth') ||
    url.pathname === '/' ||
    url.pathname.startsWith('/legal') ||
    url.pathname === '/demo' ||
    url.pathname === '/demo/exit' ||
    url.pathname.startsWith('/accept-invite') ||
    url.pathname.startsWith('/api/') ||  // API routes manejan su propia auth (401 directo, no redirect)
    url.pathname.startsWith('/_next') ||
    url.pathname.startsWith('/favicon') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/sw.js' ||
    url.pathname === '/robots.txt' ||
    url.pathname === '/sitemap.xml' ||
    url.pathname === '/apple-touch-icon.png' ||
    url.pathname === '/icon.png' ||
    url.pathname === '/og-image.png' ||
    url.pathname === '/og-image.svg' ||
    url.pathname === '/logo.svg' ||
    url.pathname === '/logo-filled.svg';

  if (!user && !isPublic) {
    url.pathname = '/auth/login';
    // Preservamos el destino original para que el callback pueda volver acá
    url.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  if (user && url.pathname === '/auth/login') {
    const next = url.searchParams.get('next');
    const safeNext = next?.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
    return NextResponse.redirect(new URL(safeNext, request.url));
  }

  return response;
}
