import { getLocale } from '@/lib/i18n/server';
import { demoRest } from '@/lib/demo/rest';

/** Datos de ejemplo para las consultas que la app hace desde el browser en la demo. */
const handler = async (request: Request) => demoRest(request, await getLocale());

export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE };
