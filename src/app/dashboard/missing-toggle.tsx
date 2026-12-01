"use client";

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
  const [confirming, setConfirming] = useState(false);
  const [busy, startTransition] = useTransition();

  if (missingSince) {
    return (
      <div role="status" className="rounded-2xl border-2 border-danger bg-danger-soft p-4">
        <p className="font-bold text-danger-strong">Режим «Пропал» включён с {formatAstana(missingSince)} (Астана)</p>
        <p className="mt-1 text-sm font-medium text-ink-2">
          Каждое открытие карточки приходит срочным уведомлением, а человеку рядом
          предлагается остаться, позвонить и отправить геопозицию.
        </p>
        <div className="mt-3">
          <Button type="button" disabled={busy} onClick={() => startTransition(() => setCardMissing(cardId, false))}>
            {busy ? "Сохраняем…" : "Нашёлся — выключить"}
          </Button>
        </div>
      </div>
    );
  }

  if (confirming) {
    return (
      <div role="group" aria-label="Включить режим «Пропал»" className="w-full rounded-2xl border-[1.5px] border-danger/40 p-4">
        <p className="text-sm font-semibold text-ink">
          На карточке появится крупный призыв о помощи, все открытия будут приходить
          со звуком.{isActive ? "" : " Внимание: QR сейчас отключён — включите его на странице QR."}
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
            {busy ? "Включаем…" : "Да, человек пропал"}
          </Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
            Отмена
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Button type="button" variant="dangerOutline" onClick={() => setConfirming(true)}>
      Пропал…
    </Button>
  );
}
