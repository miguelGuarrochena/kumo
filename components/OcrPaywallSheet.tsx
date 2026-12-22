'use client';

import { Camera } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import { useT } from '@/lib/i18n/client';
import { formatShutdownDate } from '@/lib/shutdown';

type Props = {
  open: boolean;
  onClose: () => void;
};

/** Explica a quien no tiene plan por qué no puede escanear tickets. */
export const OcrPaywallSheet = ({ open, onClose }: Props) => {
  const { t, locale } = useT();

  return (
    <Sheet open={open} onClose={onClose} title={t.ocr.paywall_title}>
      <div className="flex items-start gap-3 p-3 rounded-xl bg-sky-50 dark:bg-sky-900/20 border border-sky-100 dark:border-sky-800/50">
        <div className="w-10 h-10 rounded-lg bg-white dark:bg-slate-800 grid place-items-center shrink-0">
          <Camera className="w-5 h-5 text-sky-600 dark:text-sky-400" />
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {t.billing.sales_closed.replace('{date}', formatShutdownDate(locale))}
        </p>
      </div>
    </Sheet>
  );
};
