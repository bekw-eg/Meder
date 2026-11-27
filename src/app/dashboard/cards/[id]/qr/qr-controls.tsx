"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { reissueCode, setCardActive } from "../../actions";

export function PrintButton() {
  return (
    <Button type="button" onClick={() => window.print()}>
      Печать / сохранить в PDF
    </Button>
  );
}

type Pending = null | "reissue" | "revoke";

export function QrControls({ cardId, isActive }: { cardId: string; isActive: boolean }) {
  const [confirm, setConfirm] = useState<Pending>(null);
  const [busy, startTransition] = useTransition();

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-2xl border-2 border-line p-4">
        <h3 className="font-bold">Выпустить новый код</h3>
        <p className="mt-1 text-muted">
          Старые наклейки сразу перестанут работать. Используйте, если QR потерян
          или его сфотографировал посторонний.
        </p>
        <div className="mt-3">
          {confirm === "reissue" ? (
            <div role="group" aria-label="Подтверждение" className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="danger" disabled={busy} onClick={() => startTransition(() => reissueCode(cardId))}>
                {busy ? "Выпускаем…" : "Да, новый код"}
              </Button>
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>
                Отмена
              </Button>
            </div>
          ) : (
            <Button type="button" variant="dangerOutline" onClick={() => setConfirm("reissue")}>
              Перевыпустить QR…
            </Button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border-2 border-line p-4">
        <h3 className="font-bold">{isActive ? "Временно отключить QR" : "Включить QR"}</h3>
        <p className="mt-1 text-muted">
          {isActive
            ? "Код останется прежним, но карточка по нему не откроется, пока вы не включите её снова."
            : "Карточка снова будет открываться по текущему коду."}
        </p>
        <div className="mt-3">
          {isActive ? (
            confirm === "revoke" ? (
              <div role="group" aria-label="Подтверждение" className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="danger"
                  disabled={busy}
                  onClick={() => startTransition(() => setCardActive(cardId, false))}
                >
                  {busy ? "Отключаем…" : "Да, отключить"}
                </Button>
                <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>
                  Отмена
                </Button>
              </div>
            ) : (
              <Button type="button" variant="dangerOutline" onClick={() => setConfirm("revoke")}>
                Отключить QR…
              </Button>
            )
          ) : (
            <Button type="button" disabled={busy} onClick={() => startTransition(() => setCardActive(cardId, true))}>
              {busy ? "Включаем…" : "Включить QR"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
