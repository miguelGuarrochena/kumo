// Supabase client para uso en el browser (Client Components).

import { createBrowserClient } from '@supabase/ssr';
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { DEMO_COOKIE } from '@/lib/demo/mode';

export type BrowserClient = SupabaseClient<Database>;

const isDemo = (): boolean =>
  typeof document !== 'undefined' && document.cookie.split('; ').some((c) => c.startsWith(`${DEMO_COOKIE}=`));

export function createClient(): BrowserClient {
  if (isDemo()) {
    return createSupabaseClient<Database>(`${window.location.origin}/api/demo`, 'demo', {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  ) as unknown as BrowserClient;
}
