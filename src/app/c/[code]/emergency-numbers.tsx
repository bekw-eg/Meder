import { getDict } from "@/lib/i18n/server";

/** Экстренные номера Казахстана. */
export async function EmergencyNumbers() {
  const { dict } = await getDict();
  const t = dict.emergency;

  return (
    <section aria-labelledby="emergency" className="sticker-card mt-8 p-5">
      <h2 id="emergency" className="font-display text-lg text-ink">
        {t.title}
      </h2>
      <div className="mt-3.5 grid grid-cols-2 gap-3.5">
        <a
          href="tel:103"
          className="flex min-h-20 flex-col items-center justify-center rounded-2xl border-[1.5px] border-line bg-paper p-3 text-center text-ink transition-colors hover:border-accent hover:bg-brand-soft"
        >
          <span className="font-display text-3xl font-bold">103</span>
          <span className="mt-0.5 text-sm font-semibold">{t.ambulance}</span>
        </a>
        <a
          href="tel:112"
          className="flex min-h-20 flex-col items-center justify-center rounded-2xl border-[1.5px] border-danger/35 bg-danger-soft p-3 text-center text-danger-strong transition-colors hover:bg-danger hover:text-white"
        >
          <span className="font-display text-3xl font-bold">112</span>
          <span className="mt-0.5 text-sm font-semibold">{t.unified}</span>
        </a>
      </div>
    </section>
  );
}
