"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { formatAstana } from "@/lib/time";
import { reissueBraceletCode, setBraceletLost } from "../../actions";

type Pending = null | "lost" | "reissue";

/** Статус NFC-браслета: потерян / нашёлся и новый код для новой метки. */
export function BraceletControls({
  cardId,
  lostSince,
  teamAvailable,
}: {
  cardId: string;
  lostSince: string | null;
  /** Чат команды настроен: иначе галочку не показываем — сообщение не уйдёт. */
  teamAvailable: boolean;
}) {
  const t = useOwnerTranslator();
  const [confirm, setConfirm] = useState<Pending>(null);
  const [notifyTeam, setNotifyTeam] = useState(true);
  const [busy, startTransition] = useTransition();

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="sticker-card p-5">
        <h3 className="font-display text-lg text-ink">{t("Статус браслета")}</h3>
        {lostSince ? (
          <>
            <p role="status" className="mt-1.5 text-sm font-semibold text-danger-strong">
              {t("Потерян с") + " "}{formatAstana(lostSince)}{" " + t("(Астана)")}
            </p>
            <p className="mt-1.5 text-sm font-medium text-muted">{t("По ссылке браслета открывается заглушка без данных, а о каждом касании приходит уведомление. Наклейка с QR работает как раньше.")}</p>
            <div className="mt-4">
              <Button type="button" disabled={busy} onClick={() => startTransition(() => setBraceletLost(cardId, false))}>
                {busy ? t("Сохраняем…") : t("Браслет нашёлся")}
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1.5 text-sm font-medium text-muted">{t("Браслет при владельце: по его ссылке открывается карточка.")}</p>
            <div className="mt-4">
              {confirm === "lost" ? (
                <div role="group" aria-label={t("Подтверждение")} className="space-y-3">
                  <p className="text-sm font-semibold text-ink">{t("По ссылке браслета перестанут открываться данные карточки. Наклейка с QR продолжит работать.")}</p>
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
                      onClick={() => startTransition(() => setBraceletLost(cardId, true, teamAvailable && notifyTeam))}
                    >
                      {busy ? t("Сохраняем…") : t("Да, браслет потерян")}
                    </Button>
                    <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>{t("Отмена")}</Button>
                  </div>
                </div>
              ) : (
                <Button type="button" variant="dangerOutline" onClick={() => setConfirm("lost")}>{t("Браслет потерян…")}</Button>
              )}
            </div>
          </>
        )}
      </div>

      <div className="sticker-card p-5">
        <h3 className="font-display text-lg text-ink">{t("Новый код браслета")}</h3>
        <p className="mt-1.5 text-sm font-medium text-muted">{t("Если браслет пропал насовсем: старая метка сразу перестанет работать, новую ссылку запишите на новую метку. Метки, записанные до появления отдельной ссылки браслета, тоже стоит перезаписать.")}</p>
        <div className="mt-4">
          {confirm === "reissue" ? (
            <div role="group" aria-label={t("Подтверждение")} className="flex flex-wrap items-center gap-2.5">
              <Button type="button" variant="danger" disabled={busy} onClick={() => startTransition(() => reissueBraceletCode(cardId))}>
                {busy ? t("Выпускаем…") : t("Да, новый код")}
              </Button>
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>{t("Отмена")}</Button>
            </div>
          ) : (
            <Button type="button" variant="dangerOutline" onClick={() => setConfirm("reissue")}>{t("Выпустить новый код браслета…")}</Button>
          )}
        </div>
      </div>
    </div>
  );
}
