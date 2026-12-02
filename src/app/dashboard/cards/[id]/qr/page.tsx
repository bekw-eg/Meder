import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, ButtonLink } from "@/components/ui";
import { getOwnCardForQr } from "@/lib/owner-cards";
import { cardUrl, qrSvg } from "@/lib/qr";
import {
  firstName,
  parseStickerLang,
  parseStickerOptions,
  sortContacts,
  type StickerLang,
  type StickerOptions,
} from "@/lib/sticker";
import { PrintButton, QrControls } from "./qr-controls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "QR для печати" };

const DONE_MESSAGES: Record<string, string> = {
  created: "Карточка создана. Теперь распечатайте QR и проверьте его камерой телефона.",
  reissued: "Выпущен новый код. Старые наклейки больше не открывают карточку — распечатайте новые.",
  revoked: "QR отключён. По коду карточка больше не открывается.",
  activated: "QR снова работает.",
};

const STICKER_COPY: Record<
  StickerLang,
  {
    heading: string;
    namePrefix: (n: string) => string;
    scanHint: string;
    phonePrefix: string;
    footer: string;
  }
> = {
  bilingual: {
    heading: "Көмек керек пе? · Нужна помощь?",
    namePrefix: (n) => `${n}`,
    scanHint: "Камераны бағыттаңыз · Наведите камеру — инструкция и контакт",
    phonePrefix: "Тел:",
    footer: "Жедел жәрдем / Скорая 103 · 112 · Meder",
  },
  ru: {
    heading: "Нужна помощь?",
    namePrefix: (n) => `Меня зовут ${n}`,
    scanHint: "Наведите камеру телефона — там инструкция и номер родителя",
    phonePrefix: "Не открывается? Звоните:",
    footer: "Скорая 103 · 112 · Meder",
  },
  kk: {
    heading: "Көмек керек пе?",
    namePrefix: (n) => `Менің атым ${n}`,
    scanHint: "Телефон камерасын бағыттаңыз — нұсқаулық пен ата-ана нөмірі",
    phonePrefix: "Ашылмаса, қоңырау шалыңыз:",
    footer: "Жедел жәрдем 103 · 112 · Meder",
  },
};

function Sticker({
  svg,
  size,
  name,
  phone,
  lang,
}: {
  svg: string;
  size: "large" | "small";
  name: string | null;
  phone: string | null;
  lang: StickerLang;
}) {
  const large = size === "large";
  const copy = STICKER_COPY[lang];
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-[4mm] border-[0.6mm] border-black bg-white text-center text-black ${
        large ? "w-[70mm] gap-[1.8mm] p-[3.5mm]" : "w-[45mm] gap-[1mm] p-[2.2mm]"
      }`}
    >
      <div
        className={`flex w-full items-center justify-center gap-[1.5mm] rounded-[2mm] bg-[#b91c1c] text-white ${
          large ? "px-[2.5mm] py-[1.4mm]" : "px-[1.5mm] py-[0.8mm]"
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={large ? "size-[4.2mm] shrink-0" : "size-[2.8mm] shrink-0"}
          fill="currentColor"
        >
          <path d="M8 2h4v6h6v4h-6v6H8v-6H2V8h6V2z" />
        </svg>
        <p className={`font-extrabold uppercase leading-tight ${large ? "text-[3.6mm]" : "text-[2.2mm]"}`}>
          {copy.heading}
        </p>
      </div>
      {name ? (
        <p className={`font-bold leading-tight ${large ? "text-[3.8mm]" : "text-[2.6mm]"}`}>{copy.namePrefix(name)}</p>
      ) : null}
      <div
        aria-hidden="true"
        className={large ? "w-[52mm]" : "w-[33mm]"}
        // SVG сгенерирован на сервере библиотекой qrcode из нашей же ссылки.
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <p className={`font-semibold leading-tight ${large ? "text-[3.3mm]" : "text-[2.2mm]"}`}>
        {copy.scanHint}
      </p>
      {phone ? (
        <p className={`font-extrabold leading-tight ${large ? "text-[3.7mm]" : "text-[2.4mm]"}`}>
          {copy.phonePrefix} <span className="whitespace-nowrap">{phone}</span>
        </p>
      ) : null}
      <p className={`font-bold ${large ? "text-[2.8mm]" : "text-[2mm]"}`}>{copy.footer}</p>
    </div>
  );
}

/** Адрес страницы печати с теми же настройками наклейки. */
function qrHref(cardId: string, sheet: boolean, options: StickerOptions, lang: StickerLang): string {
  const query = new URLSearchParams();
  if (sheet) query.set("layout", "sheet");
  if (lang !== "bilingual") query.set("lang", lang);
  if (options.name) query.set("name", "1");
  if (options.phoneIndex !== null) query.set("phone", String(options.phoneIndex));
  const qs = query.toString();
  return `/dashboard/cards/${cardId}/qr${qs ? `?${qs}` : ""}`;
}

export default async function QrPage({ params, searchParams }: PageProps<"/dashboard/cards/[id]/qr">) {
  const { id } = await params;
  const query = await searchParams;
  const { done, layout } = query;
  const card = await getOwnCardForQr(id);
  if (!card) notFound();

  const url = cardUrl(card.public_code);
  const svg = await qrSvg(url);
  const sheet = layout === "sheet";
  const lang = parseStickerLang(query);
  const options = parseStickerOptions(query, card.person_name, card.contacts);
  const contacts = sortContacts(card.contacts);
  const message = typeof done === "string" ? DONE_MESSAGES[done] : undefined;

  return (
    <div className="space-y-9">
      <div className="no-print">
        <ButtonLink href="/dashboard" variant="ghost" className="min-h-10 px-4 py-1.5 text-sm">
          ← Мои карточки
        </ButtonLink>
        <h1 className="font-display mt-5 text-2xl text-ink sm:text-3xl">QR для печати: {card.person_name}</h1>
        <p className="mt-2 max-w-2xl text-base font-medium text-muted">
          По умолчанию на наклейке нет имени и диагноза — только код. Всё остальное
          человек увидит, когда отсканирует.
        </p>
      </div>

      {message ? (
        <div className="no-print">
          <Alert tone={done === "revoked" ? "info" : "success"}>{message}</Alert>
        </div>
      ) : null}

      {!card.is_active ? (
        <div className="no-print">
          <Alert>
            QR сейчас отключён: по этому коду карточка не откроется. Включите его ниже,
            прежде чем печатать.
          </Alert>
        </div>
      ) : null}

      <section aria-labelledby="print-title" className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <h2 id="print-title" className="font-display text-xl text-ink">
            Печать
          </h2>
          <nav aria-label="Макет печати" className="flex flex-wrap gap-2.5">
            <Link
              href={qrHref(card.id, false, options, lang)}
              aria-current={!sheet ? "page" : undefined}
              className={`sticker-btn min-h-11 px-4 py-1.5 text-sm ${
                !sheet ? "sticker-btn-ink" : "sticker-btn-secondary"
              }`}
            >
              Одна наклейка 7 см
            </Link>
            <Link
              href={qrHref(card.id, true, options, lang)}
              aria-current={sheet ? "page" : undefined}
              className={`sticker-btn min-h-11 px-4 py-1.5 text-sm ${
                sheet ? "sticker-btn-ink" : "sticker-btn-secondary"
              }`}
            >
              Лист A4: 12 наклеек
            </Link>
          </nav>
        </div>

        <form method="get" className="no-print sticker-card space-y-5 p-5">
          {sheet ? <input type="hidden" name="layout" value="sheet" /> : null}
          <fieldset>
            <legend className="font-display text-lg text-ink">Язык наклейки</legend>
            <div className="mt-2.5 flex flex-wrap gap-4">
              {(
                [
                  ["bilingual", "Қазақша + Русский (рекомендуем)"],
                  ["ru", "Только русский"],
                  ["kk", "Тек қазақша"],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="flex cursor-pointer items-center gap-2 font-semibold text-ink">
                  <input
                    type="radio"
                    name="lang"
                    value={value}
                    defaultChecked={lang === value}
                    className="size-5 accent-accent"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="border-t border-rule pt-4">
            <legend className="font-display text-lg text-ink">Если нет интернета</legend>
            <p className="mt-1 text-sm font-medium text-muted">
              Без связи QR не откроется. Эти строки прочитают и без него — но их увидит
              любой, кто посмотрит на наклейку.
            </p>
            <label className="mt-3 flex items-center gap-2.5 font-semibold text-ink">
              <input type="checkbox" name="name" value="1" defaultChecked={options.name !== null} className="size-5 accent-accent" />
              Имя: «{firstName(card.person_name)}»
            </label>
          </fieldset>
          {contacts.length > 0 ? (
            <fieldset>
              <legend className="font-semibold text-ink">Запасной номер</legend>
              <div className="mt-2 space-y-2">
                <label className="flex items-center gap-2.5 font-medium text-ink">
                  <input type="radio" name="phone" value="" defaultChecked={options.phoneIndex === null} className="size-5 accent-accent" />
                  Не печатать
                </label>
                {contacts.map((c, i) => (
                  <label key={`${c.phone}-${i}`} className="flex items-center gap-2.5 font-medium text-ink">
                    <input
                      type="radio"
                      name="phone"
                      value={i}
                      defaultChecked={options.phoneIndex === i}
                      className="size-5 accent-accent"
                    />
                    {c.name} — {c.phone}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <button type="submit" className="sticker-btn sticker-btn-secondary min-h-11 px-4 py-1.5 text-sm">
            Обновить наклейку
          </button>
        </form>

        <div className="print-area sticker-card overflow-x-auto bg-paper-2 p-5 sm:p-7">
          {sheet ? (
            <div className="mx-auto grid w-max grid-cols-3 gap-[5mm]">
              {Array.from({ length: 12 }, (_, i) => (
                <Sticker key={i} svg={svg} size="small" name={options.name} phone={options.phone} lang={lang} />
              ))}
            </div>
          ) : (
            <div className="flex justify-center">
              <Sticker svg={svg} size="large" name={options.name} phone={options.phone} lang={lang} />
            </div>
          )}
        </div>

        <div className="no-print flex flex-wrap gap-3">
          <PrintButton />
          <a href={`/dashboard/cards/${card.id}/qr/png`} className="sticker-btn sticker-btn-secondary">
            Скачать PNG (1200 × 1200)
          </a>
        </div>
        <p className="no-print text-sm font-medium text-muted">
          PDF: нажмите «Печать» и выберите «Сохранить как PDF» в списке принтеров.
          После печати обязательно проверьте наклейку камерой телефона.
        </p>
      </section>

      <section aria-labelledby="link-title" className="no-print sticker-rule pt-7">
        <h2 id="link-title" className="font-display text-xl text-ink">
          Ссылка в коде
        </h2>
        <p className="sticker-card mt-3 break-all p-4 font-mono text-sm font-bold text-ink">
          {url}
        </p>
      </section>

      <section aria-labelledby="manage-title" className="no-print sticker-rule space-y-4 pt-7">
        <h2 id="manage-title" className="font-display text-xl text-ink">
          Если наклейку потеряли или украли
        </h2>
        <QrControls cardId={card.id} isActive={card.is_active} />
      </section>
    </div>
  );
}
