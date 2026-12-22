'use client';

import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useT } from '@/lib/i18n/client';
import { formatShutdownDate } from '@/lib/shutdown';

export const ShutdownBanner = () => {
  const { t, locale } = useT();
  const s = t.shutdown;
  const [loading, setLoading] = useState(false);

  const onDownload = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/export/all');
      if (!res.ok) throw new Error(String(res.status));
      const filename =
        /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'kumo.xlsx';
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      // Safari necesita que la URL siga viva un rato después del click.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      toast.success(s.downloaded);
    } catch {
      toast.error(s.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label={s.aria}
      className="shrink-0 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 px-4 py-2.5 text-sm text-center text-rose-900 dark:text-rose-100 bg-rose-50 dark:bg-rose-500/10 border-b border-rose-200/60 dark:border-rose-500/20"
    >
      <p>
        <strong className="font-semibold">{s.title.replace('{date}', formatShutdownDate(locale))}</strong>{' '}
        {s.body}
      </p>
      <button
        type="button"
        onClick={onDownload}
        disabled={loading}
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-medium whitespace-nowrap disabled:opacity-70 transition-colors"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
        {loading ? s.preparing : s.cta}
      </button>
    </section>
  );
};
