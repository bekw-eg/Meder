import { Container } from "@/components/layout";
import { Icon } from "@/components/ui/icon";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getDict } from "@/lib/i18n/server";
import { PhoneIcon } from "./icons";

/** Браслет с сигналом: волны от метки и тревожный значок. Анимация отключается при «уменьшить движение». */
function LostBraceletArt() {
  return (
    <div aria-hidden className="relative mx-auto size-44">
      <div className="absolute inset-0 rounded-full bg-white/70" />
      <svg viewBox="0 0 200 200" className="relative size-full animate-[lost-float_3.2s_ease-in-out_infinite]">
        <ellipse cx="100" cy="176" rx="58" ry="8" fill="#951d31" opacity=".12" />
        <ellipse cx="100" cy="104" rx="64" ry="38" fill="none" stroke="#0b5549" strokeWidth="18" />
        <path d="M36 104 Q40 140 100 142 Q160 140 164 104" fill="none" stroke="#17877b" strokeWidth="10" strokeLinecap="round" />
        <rect x="74" y="116" width="52" height="44" rx="14" fill="#fffdf3" stroke="#102f2c" strokeWidth="5" />
        <circle cx="94" cy="138" r="6" fill="#c1283d" />
        <g fill="none" stroke="#c1283d" strokeWidth="4.5" strokeLinecap="round">
          <path d="M106 128 q8 10 0 20" className="animate-[lost-wave_1.6s_ease-out_infinite]" />
          <path d="M115 122 q13 16 0 32" className="animate-[lost-wave_1.6s_ease-out_.25s_infinite]" />
        </g>
      </svg>
      <span className="absolute right-1 top-3 grid size-14 place-items-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-danger/40" />
        <span className="relative grid size-14 place-items-center rounded-full border-4 border-white bg-danger font-display text-3xl font-bold text-white">!</span>
      </span>
    </div>
  );
}

/**
 * Заглушка для браслета, отмеченного потерянным: данных карточки нет.
 * Номера 103 и 112 остаются — вдруг рядом всё-таки человек, которому нужна помощь.
 */
export async function LostBraceletScreen({ ownerPreview, notified }: {
  ownerPreview: boolean;
  /** У владельца подключён Telegram: иначе уведомление не обещаем. */
  notified: boolean;
}) {
  const { dict } = await getDict();
  const t = dict.lostBracelet;

  return (
    <Container as="main" id="main" size="small" className="flex-1 py-6">
      <div className="flex justify-end">
        <LanguageSwitcher />
      </div>

      <section className="mt-4 overflow-hidden rounded-[2rem] border-2 border-danger/25 bg-danger-soft px-5 pb-6 pt-7 text-center">
        <LostBraceletArt />
        <h1 className="mt-4 font-display text-3xl leading-tight text-danger-strong">{t.title}</h1>
        <ul className="mt-4 flex flex-wrap justify-center gap-2 text-sm font-bold">
          <li className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-danger-strong">
            <Icon name="lock" className="size-4" />{t.hidden}
          </li>
          {notified ? (
            <li className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-ink">
              <Icon name="send" className="size-4" />{t.notified}
            </li>
          ) : null}
        </ul>
      </section>

      {ownerPreview ? (
        <p className="mt-4 rounded-2xl bg-brand-soft p-4 text-base font-semibold text-ink">{t.ownerPreview}</p>
      ) : null}

      <section aria-labelledby="lost-help" className="mt-6">
        <h2 id="lost-help" className="text-center font-display text-xl text-ink">{t.helpTitle}</h2>
        <div className="mt-4 grid gap-3">
          <a
            href="tel:103"
            className="flex min-h-20 items-center gap-4 rounded-3xl bg-danger px-5 py-4 text-white shadow-[0_6px_0_#951d31] transition-transform active:translate-y-1 active:shadow-[0_2px_0_#951d31]"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/20"><PhoneIcon className="size-6" /></span>
            <span className="font-display text-4xl font-bold leading-none">103</span>
            <span className="ml-auto text-right text-base font-bold">{dict.emergency.ambulance}</span>
          </a>
          <a
            href="tel:112"
            className="flex min-h-20 items-center gap-4 rounded-3xl border-2 border-danger bg-white px-5 py-4 text-danger-strong transition-colors hover:bg-danger-soft"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-danger-soft"><PhoneIcon className="size-6" /></span>
            <span className="font-display text-4xl font-bold leading-none">112</span>
            <span className="ml-auto text-right text-base font-bold">{dict.emergency.unified}</span>
          </a>
        </div>
      </section>
    </Container>
  );
}
