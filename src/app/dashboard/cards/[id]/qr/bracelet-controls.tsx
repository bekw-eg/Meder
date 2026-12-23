"use client";

import Image from "next/image";
import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { Icon } from "@/components/ui/icon";
import type { BraceletState, BraceletTouches } from "@/lib/bracelet";
import { formatAstana } from "@/lib/time";
import { reissueBraceletCode, setBraceletLost } from "../../actions";
import { BraceletCountdown } from "../../../bracelet-countdown";

type Pending = null | "lost" | "reissue";

const STATE_ICON: Record<BraceletState, string> = {
  ok: "/telegram/bracelet-found.png",
  pending: "/telegram/bracelet-urgent.png",
  blocked: "/telegram/bracelet-lost.png",
};

const STATE_TINT: Record<BraceletState, string> = {
  ok: "bg-brand-soft",
  pending: "bg-danger-soft",
  blocked: "bg-peach",
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 border-t border-rule py-2.5 first:border-t-0 sm:grid-cols-[13rem_1fr] sm:gap-4">
      <dt className="text-sm font-semibold text-muted">{label}</dt>
      <dd className="min-w-0 text-sm font-semibold text-ink">{children}</dd>
    </div>
  );
}

/** Статус NFC-браслета: потерян / нашёлся, подробности и новый код для новой метки. */
export function BraceletControls({
  cardId,
  state,
  lostSince,
  blockAt,
  remainingMs,
  teamAvailable,
  ownerNotified,
  teamNotified,
  code,
  link,
  qrActive,
  disabledReason,
  touches,
}: {
  cardId: string;
  /** Считает сервер: клиентские часы могут врать. */
  state: BraceletState;
  lostSince: string | null;
  blockAt: string | null;
  /** Сколько осталось до блокировки, по часам сервера. */
  remainingMs: number;
  /** Чат команды настроен: иначе галочку не показываем — сообщение не уйдёт. */
  teamAvailable: boolean;
  /** У владельца подключён Telegram: иначе уведомлений о касаниях нет. */
  ownerNotified: boolean;
  /** Владелец разрешил сообщить команде Meder о потере. */
  teamNotified: boolean;
  /** Код браслета на этой странице: действия из старой вкладки сервер отклонит. */
  code: string;
  /** Ссылка, записанная на NFC-метку браслета. */
  link: string;
  qrActive: boolean;
  disabledReason: string | null;
  touches: BraceletTouches;
}) {
  const t = useOwnerTranslator();
  const [confirm, setConfirm] = useState<Pending>(null);
  const [notifyTeam, setNotifyTeam] = useState(true);
  const [copied, setCopied] = useState(false);
  const [busy, startTransition] = useTransition();
  const lost = state !== "ok" && lostSince !== null && blockAt !== null;

  const title =
    disabledReason ? t("Носитель отключён") :
    state === "ok" ? t("Браслет работает") :
    state === "pending" ? t("Браслет потерян") :
    t("Браслет заблокирован");
  const lead =
    disabledReason ? disabledReason :
    state === "ok" ? t("Браслет при владельце: по его ссылке открывается карточка.") :
    !ownerNotified ? t(state === "pending" ? "Пока браслет открывает карточку — на случай, если он на человеке. Telegram не подключён, поэтому касания видны только в журнале. Наклейка с QR работает как раньше." : "По ссылке браслета открывается заглушка без данных. Telegram не подключён, поэтому касания видны только в журнале. Наклейка с QR работает как раньше.") :
    state === "pending" ? t("Пока браслет открывает карточку — на случай, если он на человеке. О каждом касании приходит срочное уведомление. Наклейка с QR работает как раньше.") :
    t("По ссылке браслета открывается заглушка без данных, а о каждом касании приходит уведомление. Наклейка с QR работает как раньше.");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const reissue = confirm === "reissue" ? (
    <div role="group" aria-label={t("Подтверждение")} className="space-y-3">
      <p className="text-sm font-semibold text-ink">{t("Если браслет пропал насовсем: старая метка сразу перестанет работать, новую ссылку запишите на новую метку. Если метка старая и на ней код QR, выпустите и новый QR, иначе она снова откроет карточку.")}</p>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button type="button" variant="danger" disabled={busy} onClick={() => startTransition(() => reissueBraceletCode(cardId, code))}>
          {busy ? t("Выпускаем…") : t("Да, новый код")}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>{t("Отмена")}</Button>
      </div>
    </div>
  ) : (
    <Button type="button" variant="dangerOutline" onClick={() => setConfirm("reissue")}>{t("Выпустить новый код браслета…")}</Button>
  );

  return (
    <div className="sticker-card overflow-hidden p-0">
      <div className={`flex items-start gap-4 p-5 ${STATE_TINT[state]}`}>
        <Image src={STATE_ICON[state]} alt="" width={64} height={64} unoptimized className="size-14 shrink-0 rounded-2xl sm:size-16" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="font-display text-xl text-ink">{title}</h3>
            {disabledReason ? null : state === "pending" ? (
              <span className="sticker-badge badge-warning tabular-nums">
                {t("Блокировка через")} <BraceletCountdown compact remainingMs={remainingMs} />
              </span>
            ) : state === "ok" ? (
              <span className="sticker-badge badge-success">{t("Карточка открывается")}</span>
            ) : (
              <span className="sticker-badge badge-warning">{t("Данные скрыты")}</span>
            )}
          </div>
          {lost ? (
            <p role="status" className="mt-1 text-sm font-semibold text-danger-strong">
              {t("Потерян с") + " "}{formatAstana(lostSince)}{" " + t("(Астана)")}
            </p>
          ) : null}
          <p className="mt-1.5 text-sm font-medium text-muted">{lead}</p>
        </div>
      </div>

      <div className="space-y-4 p-5">
        {state === "pending" && blockAt ? (
          <div>
            <BraceletCountdown remainingMs={remainingMs} />
            <p className="mt-2 text-sm font-semibold text-ink">{t("Заблокируется в {0} (Астана)", formatAstana(blockAt))}</p>
          </div>
        ) : null}

        {lost ? (
          <Button type="button" disabled={busy} onClick={() => startTransition(() => setBraceletLost(cardId, { code, lostSince }, false))}>
            {busy ? t("Сохраняем…") : t("Браслет нашёлся")}
          </Button>
        ) : disabledReason ? null : confirm === "lost" ? (
          <div role="group" aria-label={t("Подтверждение")} className="space-y-3 rounded-2xl bg-paper p-4">
            <p className="text-sm font-semibold text-ink">{t("Через 30 минут по ссылке браслета перестанут открываться данные карточки, если вы не нажмёте «Браслет нашёлся». Наклейка с QR продолжит работать.")}</p>
            {teamAvailable ? (
              <label className="flex items-start gap-2.5 text-sm font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={notifyTeam}
                  onChange={(event) => setNotifyTeam(event.target.checked)}
                  className="mt-0.5 size-5 shrink-0 accent-accent"
                />
                <span>{t("Сообщить команде Meder — мы свяжемся с вами по почте аккаунта")}</span>
              </label>
            ) : null}
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="danger"
                disabled={busy}
                onClick={() => startTransition(() => setBraceletLost(cardId, { code, lostSince }, true, teamAvailable && notifyTeam))}
              >
                {busy ? t("Сохраняем…") : t("Да, браслет потерян")}
              </Button>
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>{t("Отмена")}</Button>
            </div>
          </div>
        ) : (
          <Button type="button" variant="dangerOutline" onClick={() => setConfirm("lost")}>{t("Браслет потерян…")}</Button>
        )}

        {state === "blocked" ? <div className="border-t border-rule pt-4">{reissue}</div> : null}

        <details className="group rounded-2xl bg-paper">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 font-bold text-ink [&::-webkit-details-marker]:hidden">
            <Icon name="eye" className="size-5 text-accent-deep" />
            <span className="flex-1">{t("Подробнее о браслете")}</span>
            <Icon name="down" className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="px-4 pb-4">
            <dl>
              <Row label={t("Статус")}>
                {disabledReason ?? (state === "ok" ? t("Работает: открывает карточку") :
                  state === "pending" ? t("Потерян, но пока открывает карточку") :
                  t("Заблокирован: открывает заглушку без данных"))}
              </Row>
              {lost ? (
                <>
                  <Row label={t("Отмечен потерянным")}>{formatAstana(lostSince)} {t("(Астана)")}</Row>
                  <Row label={state === "pending" ? t("Заблокируется") : t("Заблокирован с")}>{formatAstana(blockAt)} {t("(Астана)")}</Row>
                  <Row label={t("Касаний после потери")}>{touches.sinceLost ?? 0}</Row>
                  <Row label={t("Команда Meder")}>{teamNotified ? t("Сообщили — команда свяжется с вами") : t("Не сообщали")}</Row>
                </>
              ) : null}
              <Row label={t("Последнее касание браслета")}>
                {touches.last ? `${formatAstana(touches.last)} ${t("(Астана)")}` : t("Ещё не было")}
              </Row>
              <Row label={t("Наклейка с QR")}>{qrActive ? t("Работает отдельно от браслета") : t("QR отключён")}</Row>
              <Row label={t("Ссылка браслета")}>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="min-w-0 break-all rounded-lg bg-surface px-2 py-1 text-xs">{link}</code>
                  <button type="button" onClick={copyLink} className="inline-flex min-h-9 items-center gap-1 text-sm font-bold text-accent-deep underline-offset-2 hover:underline">
                    {copied ? <><Icon name="check" className="size-4" />{t("Скопировано")}</> : t("Скопировать")}
                  </button>
                </div>
              </Row>
            </dl>
            {state !== "blocked" ? (
              <div className="mt-3 border-t border-rule pt-4">
                <h4 className="font-bold text-ink">{t("Новый код браслета")}</h4>
                {confirm !== "reissue" ? (
                  <p className="mb-3 mt-1 text-sm font-medium text-muted">{t("Если браслет пропал насовсем: старая метка сразу перестанет работать, новую ссылку запишите на новую метку. Если метка старая и на ней код QR, выпустите и новый QR, иначе она снова откроет карточку.")}</p>
                ) : <div className="mt-2" />}
                {reissue}
              </div>
            ) : null}
          </div>
        </details>
      </div>
    </div>
  );
}
