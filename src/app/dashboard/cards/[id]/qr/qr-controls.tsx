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

export function QrControls({ cardId, isActive }: { cardId: string; isActive: boolean }) {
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
              <Button type="button" variant="danger" disabled={busy} onClick={() => startTransition(() => reissueCode(cardId))}>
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
        <h3 className="font-display text-lg text-ink">{isActive ? t("Временно отключить QR") : t("Включить QR")}</h3>
        <p className="mt-1.5 text-sm font-medium text-muted">
          {isActive
            ? t("Карточка не откроется, пока не включите снова.")
            : t("Карточка снова будет открываться по текущему коду.")}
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
              <Button type="button" variant="dangerOutline" onClick={() => setConfirm("revoke")}>{t("Отключить QR…")}</Button>
            )
          ) : (
            <Button type="button" disabled={busy} onClick={() => startTransition(() => setCardActive(cardId, true))}>
              {busy ? t("Включаем…") : t("Включить QR")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
