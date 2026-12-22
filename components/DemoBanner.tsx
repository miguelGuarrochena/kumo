import { getMessages } from '@/lib/i18n/server';

export const DemoBanner = async () => {
  const { demo } = await getMessages();
  return (
    <section
      aria-label={demo.aria}
      className="shrink-0 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm text-center text-indigo-900 dark:text-indigo-100 bg-indigo-50 dark:bg-indigo-500/10 border-b border-indigo-200/60 dark:border-indigo-500/20"
    >
      <p>
        <strong className="font-semibold">{demo.title}</strong> {demo.body}
      </p>
      {/* <a> y no <Link>: el prefetch de Next ejecutaría la salida. */}
      <a href="/demo/exit" className="font-medium underline underline-offset-2 hover:no-underline">
        {demo.exit}
      </a>
    </section>
  );
};
