import { NextResponse } from 'next/server';
import { getLocale, getMessages } from '@/lib/i18n/server';
import { formatShutdownDate } from '@/lib/shutdown';

/** Kumo cierra: ya no se venden planes. Cubre también pestañas viejas abiertas. */
export const POST = async () => {
  const [t, locale] = await Promise.all([getMessages(), getLocale()]);
  return NextResponse.json(
    { error: t.billing.sales_closed.replace('{date}', formatShutdownDate(locale)), code: 'SALES_CLOSED' },
    { status: 410 },
  );
};
