"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { deleteCard } from "../../actions";

/** Удаление в два шага: случайный клик ничего не удалит. */
export function DeleteCardButton({ cardId }: { cardId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <Button type="button" variant="dangerOutline" onClick={() => setConfirming(true)}>
        Удалить карточку…
      </Button>
    );
  }

  return (
    <div role="group" aria-label="Подтверждение удаления" className="flex flex-wrap items-center gap-3">
      <p className="font-semibold">Удалить навсегда? Отменить будет нельзя.</p>
      <Button
        type="button"
        variant="danger"
        disabled={pending}
        onClick={() => startTransition(() => deleteCard(cardId))}
      >
        {pending ? "Удаляем…" : "Да, удалить"}
      </Button>
      <Button type="button" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
        Отмена
      </Button>
    </div>
  );
}
