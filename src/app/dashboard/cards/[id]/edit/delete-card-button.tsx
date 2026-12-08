"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { deleteCard } from "../../actions";

/** Удаление в два шага: случайный клик ничего не удалит. */
export function DeleteCardButton({ cardId }: { cardId: string }) {
  const t = useOwnerTranslator();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <Button type="button" variant="dangerOutline" onClick={() => setConfirming(true)}>{t("Удалить карточку…")}</Button>
    );
  }

  return (
    <div role="group" aria-label={t("Подтверждение удаления")} className="flex flex-wrap items-center gap-3">
      <p className="font-semibold">{t("Удалить навсегда? Отменить будет нельзя.")}</p>
      <Button
        type="button"
        variant="danger"
        disabled={pending}
        onClick={() => startTransition(() => deleteCard(cardId))}
      >
        {pending ? t("Удаляем…") : t("Да, удалить")}
      </Button>
      <Button type="button" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>{t("Отмена")}</Button>
    </div>
  );
}
