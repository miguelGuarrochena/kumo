import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { Locale } from '@/lib/i18n/types';
import type { Database } from '@/lib/supabase/database.types';
import { buildDemoData } from './data';
import { demoRest } from './rest';

/** Cliente con la interfaz de Supabase que solo conoce los datos de ejemplo. */
export const createDemoClient = (locale: Locale): SupabaseClient<Database> => {
  const client = createClient<Database>('http://demo.invalid', 'demo', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => demoRest(new Request(input, init), locale) },
  });
  const user = buildDemoData(locale, new Date()).user as User;
  client.auth.getUser = async () => ({ data: { user }, error: null });
  return client;
};
