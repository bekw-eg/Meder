"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { reissueCode, setCardActive } from "../../actions";

export function PrintButton() {
  const t = useOwnerTranslator();
  return (
    <Button type="button" onClick={() => window.print()}>{t("Печать / сохранить в PDF")}</Button>
  );
}

type Pending = null | "reissue" | "revoke";

export function QrControls({ cardId, code, isActive }: { cardId: string; code: string; isActive: boolean }) {
  const t = useOwnerTranslator();
  const [confirm, setConfirm] = useState<Pending>(null);
  const [busy, startTransition] = useTransition();

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="sticker-card p-5">
        <h3 className="font-display text-lg text-ink">{t("Выпустить новый код")}</h3>
        <p className="mt-1.5 text-sm font-medium text-muted">{t("Старые наклейки сразу перестанут работать. Отдельная ссылка NFC-браслета не изменится.")}</p>
        <div className="mt-4">
          {confirm === "reissue" ? (
            <div role="group" aria-label={t("Подтверждение")} className="flex flex-wrap items-center gap-2.5">
              <Button type="button" variant="danger" disabled={busy} onClick={() => startTransition(() => reissueCode(cardId, code))}>
                {busy ? t("Выпускаем…") : t("Да, новый код")}
              </Button>
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>{t("Отмена")}</Button>
            </div>
          ) : (
            <Button type="button" variant="dangerOutline" onClick={() => setConfirm("reissue")}>{t("Перевыпустить QR…")}</Button>
          )}
        </div>
      </div>

      <div className="sticker-card p-5">
        <h3 className="font-display text-lg text-ink">{isActive ? t("Отключить всю карточку") : t("Включить карточку")}</h3>
        <p className="mt-1.5 text-sm font-medium text-muted">
          {isActive
            ? t("Все QR-коды и NFC-метки перестанут открывать карточку. Для одной вещи используйте Meder ID.")
            : t("Заработают только те носители, которые включены в Meder ID.")}
        </p>
        <div className="mt-4">
          {isActive ? (
            confirm === "revoke" ? (
              <div role="group" aria-label={t("Подтверждение")} className="flex flex-wrap items-center gap-2.5">
                <Button
                  type="button"
                  variant="danger"
                  disabled={busy}
                  onClick={() => startTransition(() => setCardActive(cardId, false))}
                >
                  {busy ? t("Отключаем…") : t("Да, отключить")}
                </Button>
                <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>{t("Отмена")}</Button>
              </div>
            ) : (
              <Button type="button" variant="dangerOutline" onClick={() => setConfirm("revoke")}>{t("Отключить всю карточку")}</Button>
            )
          ) : (
            <Button type="button" disabled={busy} onClick={() => startTransition(() => setCardActive(cardId, true))}>
              {busy ? t("Включаем…") : t("Включить карточку")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
