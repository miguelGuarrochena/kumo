import { NextResponse } from 'next/server';
import { DEMO_COOKIE } from '@/lib/demo/mode';

export const dynamic = 'force-dynamic';

export const GET = (request: Request) => {
  const response = NextResponse.redirect(new URL('/', request.url));
  response.cookies.delete(DEMO_COOKIE);
  return response;
};
