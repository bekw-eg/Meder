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
    <section className="space-y-4 rounded-2xl border-2 border-line p-5">
      <h2 className="text-xl font-bold">Подключить</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Нажмите «Получить ссылку».</li>
        <li>Откройте ссылку — Telegram запустит бота @{botUsername}.</li>
        <li>Нажмите «Start» в чате. Готово — обновите эту страницу.</li>
      </ol>

      {state.error ? <Alert>{state.error}</Alert> : null}

      {link ? (
        <div className="space-y-3">
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-strong"
          >
            Открыть @{botUsername} в Telegram
          </a>
          <p className="text-sm text-muted">
            Или отправьте боту сообщение:{" "}
            <code className="break-all rounded bg-surface px-1.5 py-0.5 font-mono text-ink">/start {state.code}</code>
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
    <section className="space-y-4 rounded-2xl border-2 border-brand bg-brand-soft p-5">
      <h2 className="text-xl font-bold text-brand-strong">Telegram подключён</h2>
      <p>Уведомления об открытии ваших карточек приходят в чат с ботом.</p>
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
