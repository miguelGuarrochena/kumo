import { parseLocalDate } from '@/lib/date';
import { localeTag } from '@/lib/i18n/locale';
import type { Locale } from '@/lib/i18n/types';

/** Último día de uso de Kumo. */
export const SHUTDOWN_DATE = '2027-02-28';

export const formatShutdownDate = (locale: Locale): string =>
  new Intl.DateTimeFormat(localeTag(locale), { day: 'numeric', month: 'long', year: 'numeric' })
    .format(parseLocalDate(SHUTDOWN_DATE)!);
