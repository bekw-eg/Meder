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
          className="sticker-card sticker-hover flex min-h-20 flex-col items-center justify-center bg-accent-2 p-3 text-center text-ink"
        >
          <span className="font-display text-3xl">103</span>
          <span className="mt-0.5 text-sm font-bold">{t.ambulance}</span>
        </a>
        <a
          href="tel:112"
          className="sticker-card sticker-hover flex min-h-20 flex-col items-center justify-center bg-accent p-3 text-center text-accent-ink"
        >
          <span className="font-display text-3xl">112</span>
          <span className="mt-0.5 text-sm font-bold">{t.unified}</span>
        </a>
      </div>
    </section>
  );
}
