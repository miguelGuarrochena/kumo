/** Cookie que activa la demo pública: datos de ejemplo, solo lectura, sin Supabase. */
export const DEMO_COOKIE = 'kumo_demo';

/** Únicas APIs que responden en la demo. El resto podría tocar servicios reales. */
const DEMO_API_ALLOWED = ['/api/export/', '/api/exchange-rates', '/api/locale', '/api/demo/'];

export const isApiAllowedInDemo = (pathname: string): boolean =>
  DEMO_API_ALLOWED.some((prefix) => pathname.startsWith(prefix));
