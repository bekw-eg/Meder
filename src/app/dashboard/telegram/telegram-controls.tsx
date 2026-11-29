"use client";

import { useState, useTransition } from "react";
import { Alert, Button } from "@/components/ui";
import { formatAstana } from "@/lib/time";
import {
  createLinkCode,
  sendTestMessage,
  unlinkTelegram,
  type LinkCodeState,
  type TestState,
} from "./actions";

export function LinkTelegram({ botUsername }: { botUsername: string }) {
  const [state, setState] = useState<LinkCodeState>({});
  const [pending, startTransition] = useTransition();

  const link = state.code ? `https://t.me/${botUsername}?start=${state.code}` : null;

  return (
    <section className="sticker-card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">Подключить</h2>
      <ol className="list-decimal space-y-1.5 pl-5 font-medium text-ink-2">
        <li>Нажмите «Получить ссылку».</li>
        <li>Откройте ссылку — Telegram запустит бота @{botUsername}.</li>
        <li>Нажмите «Start» в чате. Готово — обновите эту страницу.</li>
      </ol>

      {state.error ? <Alert>{state.error}</Alert> : null}

      {link ? (
        <div className="space-y-3">
          <a href={link} target="_blank" rel="noreferrer" className="sticker-btn sticker-btn-primary">
            Открыть @{botUsername} в Telegram
          </a>
          <p className="text-sm font-medium text-muted">
            Или отправьте боту сообщение:{" "}
            <code className="break-all rounded-md border border-ink bg-paper-2 px-2 py-0.5 font-mono font-bold text-ink">
              /start {state.code}
            </code>
            <br />
            Код одноразовый, действует до {state.expiresAt ? formatAstana(state.expiresAt) : "—"} (Астана).
          </p>
        </div>
      ) : (
        <Button type="button" disabled={pending} onClick={() => startTransition(async () => setState(await createLinkCode()))}>
          {pending ? "Создаём…" : "Получить ссылку"}
        </Button>
      )}
    </section>
  );
}

export function LinkedTelegram() {
  const [test, setTest] = useState<TestState>({});
  const [pending, startTransition] = useTransition();

  return (
    <section className="rounded-2xl border-[1.5px] border-success/35 bg-success-soft space-y-4 p-5 text-ink shadow-xs sm:p-6">
      <h2 className="font-display text-xl text-ink">Telegram подключён</h2>
      <p className="font-semibold">Уведомления об открытии ваших карточек приходят в чат с ботом.</p>
      {test.result === "sent" ? <Alert tone="success">Тестовое сообщение отправлено — проверьте Telegram.</Alert> : null}
      {test.result === "failed" ? (
        <Alert>Не удалось отправить. Возможно, вы заблокировали бота — откройте чат и нажмите «Start».</Alert>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="secondary" disabled={pending} onClick={() => startTransition(async () => setTest(await sendTestMessage()))}>
          Отправить тестовое сообщение
        </Button>
        <Button type="button" variant="dangerOutline" disabled={pending} onClick={() => startTransition(() => unlinkTelegram())}>
          Отключить Telegram
        </Button>
      </div>
    </section>
  );
}
