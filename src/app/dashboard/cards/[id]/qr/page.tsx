import { PageHeader, Stack } from "@/components/layout";
import type { Metadata } from "next";
import { getOwnerTranslator } from "@/lib/i18n/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, ButtonLink } from "@/components/ui";
import { getBraceletTouches, getOwnCardForQr } from "@/lib/owner-cards";
import { carrierName, findCarrier, mainActive } from "@/lib/carriers";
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
import { canNotifyTeam, hasNotificationChats } from "@/lib/notify";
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
  created: "Карточка создана. Проверьте её с другого телефона: печатать для этого ничего не нужно. Наклейка для печати ниже.",
  reissued: "Выпущен новый код QR. Старые наклейки больше не открывают карточку — распечатайте новые. Код браслета не изменился.",
  revoked: "Карточка отключена для всех носителей.",
  activated: "Карточка включена. Проверьте состояние отдельных кодов в Meder ID.",
  braceletLost: "Браслет отмечен потерянным. Через 30 минут по нему начнёт открываться заглушка без данных, если вы не нажмёте «Браслет нашёлся». Наклейка с QR работает как раньше.",
  braceletFound: "Отметка о потере снята.",
  stale: "Данные уже изменились в другой вкладке. Проверьте текущее состояние и повторите действие, если оно ещё нужно.",
  braceletReissued: "Выпущен новый код браслета. Старая метка больше не открывает карточку — запишите новую ссылку на метку.",
};

/** Адрес страницы печати с теми же настройками наклейки. */
function qrHref(cardId: string, sheet: boolean, options: StickerOptions, lang: StickerLang, carrierId?: string): string {
  const query = new URLSearchParams();
  if (carrierId) query.set("carrier", carrierId);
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

  const carrier = findCarrier(card.card_carriers, query.carrier);
  if (!carrier) notFound();
  const main = carrier.kind === "main";
  const band = carrier.kind === "bracelet";
  const target = main ? undefined : carrier.id;
  const ids = `/dashboard/cards/${id}/ids`;
  const url = cardUrl(carrier.code) + (band ? "?src=qr" : "");
  const svg = await qrSvg(url);
  const sheet = layout === "sheet";
  const lang = parseStickerLang(query);
  const options = parseStickerOptions(query, card.person_name, card.contacts);
  const contacts = sortContacts(card.contacts);
  const message = typeof done === "string" ? DONE_MESSAGES[done] : undefined;
  const bracelet = braceletState(card.bracelet_lost_since);
  const braceletBlockTime = card.bracelet_lost_since ? braceletBlockAt(card.bracelet_lost_since).toISOString() : null;
  const braceletLeftMs = braceletRemainingMs(card.bracelet_lost_since);
  const braceletTouches = main ? await getBraceletTouches(card.id, card.bracelet_lost_since) : null;
  // Ошибка проверки не повод пугать: молчим о Telegram, только если его точно нет.
  const ownerNotified = !main || bracelet === "ok" || await hasNotificationChats(card.owner_id).catch(() => true);
  const braceletLink = nfcUrl(cardUrl(card.bracelet_code));
  const tag = main ? card.card_carriers.find(item => item.kind === "bracelet") : carrier;
  const tagWorks = card.is_active && !!tag?.enabled && (tag.kind !== "bracelet" || bracelet === "ok");
  const tagLink = main ? braceletLink : nfcUrl(cardUrl(carrier.code));

  return (
    <Stack gap="lg" className="qr-page">
      <div className="no-print">
        <ButtonLink href="/dashboard" variant="ghost" className="min-h-10 px-4 py-1.5 text-sm">{t("← Мои карточки")}</ButtonLink>
        <PageHeader title={t("QR для печати:") + " " + card.person_name} />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-control bg-brand-soft px-4 py-2">
          <strong className="min-w-0">{carrierName(carrier.kind, carrier.label, t)}</strong>
          <ButtonLink href={ids} variant="ghost" className="px-0">Meder ID · {t("Все носители")}</ButtonLink>
        </div>
      </div>

      {message ? (
        <div className="no-print">
          <Alert tone={done === "revoked" || done === "braceletLost" || done === "stale" ? "info" : "success"}>{t(message)}
            {done === "created" && <ButtonLink href={`/dashboard/cards/${card.id}/check`} className="mt-3">{t("Проверить карточку")}</ButtonLink>}
          </Alert>
        </div>
      ) : null}

      {!card.is_active ? (
        <div className="no-print">
          <Alert>{t("Карточка отключена для всех носителей.")}</Alert>
        </div>
      ) : null}
      {(!carrier.enabled || (band && bracelet !== "ok")) && (
        <div className="no-print">
          <Alert>{!carrier.enabled ? t("Носитель отключён") : t("Браслет потерян")}
            <Link href={ids} className="ml-2 underline">Meder ID</Link>
          </Alert>
        </div>
      )}

      <section aria-labelledby="print-title" className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <h2 id="print-title" className="font-display text-xl text-ink">{t("Печать")}</h2>
          <nav aria-label={t("Макет печати")} className="flex flex-wrap gap-2.5">
            <Link
              href={qrHref(card.id, false, options, lang, target)}
              aria-current={!sheet ? "page" : undefined}
              className={`sticker-btn min-h-11 px-4 py-1.5 text-sm ${
                !sheet ? "sticker-btn-ink" : "sticker-btn-secondary"
              }`}
            >{t("Одна наклейка 7 см")}</Link>
            <Link
              href={qrHref(card.id, true, options, lang, target)}
              aria-current={sheet ? "page" : undefined}
              className={`sticker-btn min-h-11 px-4 py-1.5 text-sm ${
                sheet ? "sticker-btn-ink" : "sticker-btn-secondary"
              }`}
            >{t("Лист A4: 12 наклеек")}</Link>
          </nav>
        </div>

        <form method="get" className="no-print sticker-card space-y-5 p-5">
          {target && <input type="hidden" name="carrier" value={target} />}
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
            <div className="mx-auto grid w-max grid-cols-3 gap-[4mm]">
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
          <a href={`/dashboard/cards/${card.id}/qr/png${target ? "?carrier=" + target : ""}`} className="sticker-btn sticker-btn-secondary">{t("Скачать PNG (1200 × 1200)")}</a>
        </div>
        <p className="no-print text-sm font-medium text-muted">{t("Для PDF выберите «Сохранить как PDF» в окне печати. После печати проверьте QR камерой.")}</p>
        {sheet && <p className="no-print text-sm font-semibold">{t("На листе 12 копий одного кода. Для разных вещей создайте отдельные носители.")}</p>}
        {main ? <ButtonLink className="no-print" href={`/dashboard/cards/${card.id}/check`}>Meder Check · {t("Проверить карточку")}</ButtonLink>
          : <ButtonLink className="no-print" href={ids}>Meder ID · {t("Обновить открытия")}</ButtonLink>}
      </section>

      <section aria-labelledby="link-title" className="no-print sticker-rule pt-7">
        <h2 id="link-title" className="font-display text-xl text-ink">{t("Ссылка в коде")}</h2>
        <p className="sticker-card mt-3 break-all p-4 font-mono text-sm font-bold text-ink">
          {url}
        </p>
      </section>

      <section aria-labelledby="nfc-title" className="no-print sticker-rule space-y-3 pt-7">
        <h2 id="nfc-title" className="font-display text-xl text-ink">{t("NFC-метка")}</h2>
        {main && braceletTouches ? <>
        <p className="max-w-2xl text-base font-medium text-muted">{t("Браслет или брелок с NFC: достаточно поднести телефон — карточка откроется без камеры. У браслета своя ссылка, отдельная от QR: если браслет потеряется, его можно отключить, а наклейка продолжит работать.")}</p>
        <BraceletControls
          cardId={card.id}
          state={bracelet}
          lostSince={card.bracelet_lost_since}
          blockAt={braceletBlockTime}
          remainingMs={braceletLeftMs}
          teamAvailable={canNotifyTeam()}
          ownerNotified={ownerNotified}
          teamNotified={card.bracelet_notify_team}
          code={card.bracelet_code}
          link={braceletLink}
          qrActive={mainActive(card)}
          disabledReason={!card.is_active ? t("Карточка отключена для всех носителей.")
            : !card.card_carriers.some(item => item.kind === "bracelet" && item.enabled)
              ? t("Браслет отключён в Meder ID.") : null}
          touches={braceletTouches}
        />
        </> : <p className="text-muted">{t("QR и NFC этой вещи используют один код. При отключении носителя обе ссылки перестанут работать.")}</p>}
        {tagWorks ? <NfcWriter key={tagLink} url={tagLink} />
          : <Alert tone="info">{t("Сейчас эту ссылку нельзя записать на новую метку: носитель отключён или браслет отмечен потерянным. Включите носитель, снимите отметку или выпустите новый код.")}</Alert>}
      </section>

      {main && <section aria-labelledby="manage-title" className="no-print sticker-rule space-y-4 pt-7">
        <h2 id="manage-title" className="font-display text-xl text-ink">{t("Если наклейку потеряли или украли")}</h2>
        <ButtonLink href={ids} variant="secondary">Meder ID · {t("Отключить одну вещь")}</ButtonLink>
        <QrControls cardId={card.id} code={card.public_code} isActive={card.is_active} />
      </section>}
    </Stack>
  );
}
