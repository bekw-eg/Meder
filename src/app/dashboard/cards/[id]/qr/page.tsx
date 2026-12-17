import { PageHeader, Stack } from "@/components/layout";
import type { Metadata } from "next";
import { getOwnerTranslator } from "@/lib/i18n/server";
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
import { braceletBlockAt, braceletRemainingMs, braceletState } from "@/lib/bracelet";
import { nfcUrl } from "@/lib/nfc";
import { formatAstana } from "@/lib/time";
import { canNotifyTeam } from "@/lib/notify";
import { BraceletControls } from "./bracelet-controls";
import { NfcWriter } from "./nfc-writer";
import { PrintButton, QrControls } from "./qr-controls";
import { Sticker } from "./sticker";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getOwnerTranslator();
  return { title: t("QR для печати") };
}

const DONE_MESSAGES: Record<string, string> = {
  created: "Карточка создана. Теперь распечатайте QR и проверьте его камерой телефона.",
  reissued: "Выпущен новый код QR. Старые наклейки больше не открывают карточку — распечатайте новые. Код браслета не изменился.",
  revoked: "QR отключён. По коду карточка больше не открывается.",
  activated: "QR снова работает.",
  braceletLost: "Браслет отмечен потерянным. Через 30 минут по нему начнёт открываться заглушка без данных, если вы не нажмёте «Браслет нашёлся». Наклейка с QR работает как раньше.",
  braceletFound: "Браслет снова открывает карточку.",
  braceletReissued: "Выпущен новый код браслета. Старая метка больше не открывает карточку — запишите новую ссылку на метку.",
};

/** Адрес страницы печати с теми же настройками наклейки. */
function qrHref(cardId: string, sheet: boolean, options: StickerOptions, lang: StickerLang): string {
  const query = new URLSearchParams();
  if (sheet) query.set("layout", "sheet");
  if (lang !== "bilingual") query.set("lang", lang);
  if (options.name) query.set("name", "1");
  // Пустой phone — «не печатать»: без параметра по умолчанию печатается главный номер.
  query.set("phone", options.phoneIndex === null ? "" : String(options.phoneIndex));
  const qs = query.toString();
  return `/dashboard/cards/${cardId}/qr${qs ? `?${qs}` : ""}`;
}

export default async function QrPage({ params, searchParams }: PageProps<"/dashboard/cards/[id]/qr">) {
  const t = await getOwnerTranslator();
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
  const bracelet = braceletState(card.bracelet_lost_since);
  const braceletBlockTime = card.bracelet_lost_since ? braceletBlockAt(card.bracelet_lost_since).toISOString() : null;
  const braceletLeftMs = braceletRemainingMs(card.bracelet_lost_since);

  return (
    <Stack gap="lg" className="qr-page">
      <div className="no-print">
        <ButtonLink href="/dashboard" variant="ghost" className="min-h-10 px-4 py-1.5 text-sm">{t("← Мои карточки")}</ButtonLink>
        <PageHeader title={t("QR для печати:") + " " + card.person_name} />
      </div>

      {message ? (
        <div className="no-print">
          <Alert tone={done === "revoked" || done === "braceletLost" ? "info" : "success"}>{t(message)}</Alert>
        </div>
      ) : null}

      {!card.is_active ? (
        <div className="no-print">
          <Alert>{t("QR сейчас отключён: по этому коду карточка не откроется. Включите его ниже, прежде чем печатать.")}</Alert>
        </div>
      ) : null}

      <section aria-labelledby="print-title" className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <h2 id="print-title" className="font-display text-xl text-ink">{t("Печать")}</h2>
          <nav aria-label={t("Макет печати")} className="flex flex-wrap gap-2.5">
            <Link
              href={qrHref(card.id, false, options, lang)}
              aria-current={!sheet ? "page" : undefined}
              className={`sticker-btn min-h-11 px-4 py-1.5 text-sm ${
                !sheet ? "sticker-btn-ink" : "sticker-btn-secondary"
              }`}
            >{t("Одна наклейка 7 см")}</Link>
            <Link
              href={qrHref(card.id, true, options, lang)}
              aria-current={sheet ? "page" : undefined}
              className={`sticker-btn min-h-11 px-4 py-1.5 text-sm ${
                sheet ? "sticker-btn-ink" : "sticker-btn-secondary"
              }`}
            >{t("Лист A4: 12 наклеек")}</Link>
          </nav>
        </div>

        <form method="get" className="no-print sticker-card space-y-5 p-5">
          {sheet ? <input type="hidden" name="layout" value="sheet" /> : null}
          <fieldset>
            <legend className="font-display text-lg text-ink">{t("Язык наклейки")}</legend>
            <div className="mt-2.5 flex flex-wrap gap-4">
              {(
                [
                  ["bilingual", t("Қазақша + Русский (рекомендуем)")],
                  ["ru", t("Только русский")],
                  ["kk", t("Тек қазақша")],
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
            <legend className="font-display text-lg text-ink">{t("Текст на самой наклейке (работает без интернета)")}</legend>
            <label className="mt-2.5 flex items-center gap-2.5 font-semibold text-ink">
              <input type="checkbox" name="name" value="1" defaultChecked={options.name !== null} className="size-5 accent-accent" />{t("Имя: «")}{firstName(card.person_name)}»
            </label>
          </fieldset>
          {contacts.length > 0 ? (
            <fieldset>
              <legend className="font-semibold text-ink">{t("Запасной номер")}</legend>
              <p className="mt-1 text-sm font-medium text-muted">{t("Помогает, если у нашедшего нет интернета или сайт не открылся. Этот номер и так видит каждый, кто отсканирует QR.")}</p>
              <div className="mt-2 space-y-2">
                <label className="flex items-center gap-2.5 font-medium text-ink">
                  <input type="radio" name="phone" value="" defaultChecked={options.phoneIndex === null} className="size-5 accent-accent" />{t("Не печатать")}</label>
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
          <button type="submit" className="sticker-btn sticker-btn-secondary min-h-11 px-4 py-1.5 text-sm">{t("Обновить наклейку")}</button>
        </form>

        <div className="print-area sticker-card bg-paper-2 p-4 sm:p-7">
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
          <a href={`/dashboard/cards/${card.id}/qr/png`} className="sticker-btn sticker-btn-secondary">{t("Скачать PNG (1200 × 1200)")}</a>
        </div>
        <p className="no-print text-sm font-medium text-muted">{t("Для PDF выберите «Сохранить как PDF» в окне печати. После печати проверьте QR камерой.")}</p>
      </section>

      <section aria-labelledby="link-title" className="no-print sticker-rule pt-7">
        <h2 id="link-title" className="font-display text-xl text-ink">{t("Ссылка в коде")}</h2>
        <p className="sticker-card mt-3 break-all p-4 font-mono text-sm font-bold text-ink">
          {url}
        </p>
      </section>

      <section aria-labelledby="nfc-title" className="no-print sticker-rule space-y-3 pt-7">
        <h2 id="nfc-title" className="font-display text-xl text-ink">{t("NFC-метка")}</h2>
        <p className="max-w-2xl text-base font-medium text-muted">{t("Браслет или брелок с NFC: достаточно поднести телефон — карточка откроется без камеры. У браслета своя ссылка, отдельная от QR: если браслет потеряется, его можно отключить, а наклейка продолжит работать.")}</p>
        {bracelet === "pending" && braceletBlockTime ? (
          <Alert tone="info">{t("Браслет отмечен потерянным. В {0} (Астана) его ссылка перестанет открывать карточку, если вы не нажмёте «Браслет нашёлся».", formatAstana(braceletBlockTime))}</Alert>
        ) : bracelet === "blocked" ? (
          <Alert tone="info">{t("Браслет отмечен потерянным: по его ссылке карточка не откроется. Когда он найдётся, включите его ниже.")}</Alert>
        ) : null}
        <NfcWriter url={nfcUrl(cardUrl(card.bracelet_code))} />
        <BraceletControls
          cardId={card.id}
          state={bracelet}
          lostSince={card.bracelet_lost_since}
          blockAt={braceletBlockTime}
          remainingMs={braceletLeftMs}
          teamAvailable={canNotifyTeam()}
        />
      </section>

      <section aria-labelledby="manage-title" className="no-print sticker-rule space-y-4 pt-7">
        <h2 id="manage-title" className="font-display text-xl text-ink">{t("Если наклейку потеряли или украли")}</h2>
        <QrControls cardId={card.id} isActive={card.is_active} />
      </section>
    </Stack>
  );
}
