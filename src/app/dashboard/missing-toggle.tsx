"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { formatAstana } from "@/lib/time";
import { setCardMissing } from "./cards/actions";

/** Включение и выключение режима «Пропал» на карточке в кабинете. */
export function MissingToggle({
  cardId,
  missingSince,
  isActive,
}: {
  cardId: string;
  missingSince: string | null;
  isActive: boolean;
}) {
  const t = useOwnerTranslator();
  const [confirming, setConfirming] = useState(false);
  const [busy, startTransition] = useTransition();

  if (missingSince) {
    return (
      <div role="status" className="rounded-2xl border-2 border-danger bg-danger-soft p-4">
        <p className="font-bold text-danger-strong">{t("Режим «Пропал» включён с") + " "}{formatAstana(missingSince)}{" " + t("(Астана)")}</p>
        <p className="mt-1 text-sm font-medium text-ink-2">{t("Каждое открытие карточки приходит срочным уведомлением, а человеку рядом предлагается остаться, позвонить и отправить геопозицию.")}</p>
        <div className="mt-3">
          <Button type="button" disabled={busy} onClick={() => startTransition(() => setCardMissing(cardId, false))}>
            {busy ? t("Сохраняем…") : t("Нашёлся — выключить")}
          </Button>
        </div>
      </div>
    );
  }

  if (confirming) {
    return (
      <div role="group" aria-label={t("Включить режим «Пропал»")} className="w-full rounded-2xl border-[1.5px] border-danger/40 p-4">
        <p className="text-sm font-semibold text-ink">{t("На карточке появится крупный призыв о помощи, все открытия будут приходить со звуком.")}{isActive ? "" : t("Внимание: QR сейчас отключён — включите его на странице QR.")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2.5">
          <Button
            type="button"
            variant="danger"
            disabled={busy}
            onClick={() => startTransition(async () => {
              await setCardMissing(cardId, true);
              setConfirming(false);
            })}
          >
            {busy ? t("Включаем…") : t("Да, человек пропал")}
          </Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>{t("Отмена")}</Button>
        </div>
      </div>
    );
  }

  return (
    <Button type="button" variant="dangerOutline" onClick={() => setConfirming(true)}>{t("Пропал…")}</Button>
  );
}
