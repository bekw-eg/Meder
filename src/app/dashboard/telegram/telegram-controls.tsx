"use client";

import { useActionState, useState, useTransition } from "react";
import { Alert, Button, inputStyles } from "@/components/ui";
import { formatAstana } from "@/lib/time";
import {
  createLinkCode,
  createRecipientInvite,
  removeRecipient,
  type InviteState,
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

export interface RecipientItem {
  id: string;
  label: string;
  createdAt: string;
}

export function Recipients({
  botUsername,
  recipients,
  max,
}: {
  botUsername: string;
  recipients: RecipientItem[];
  max: number;
}) {
  const [state, action, pending] = useActionState<InviteState, FormData>(createRecipientInvite, {});
  const [removing, startRemove] = useTransition();
  const link = state.code ? `https://t.me/${botUsername}?start=${state.code}` : null;

  return (
    <section aria-labelledby="recipients-title" className="sticker-card space-y-4 p-5 sm:p-6">
      <h2 id="recipients-title" className="font-display text-xl text-ink">
        Кто ещё получает уведомления
      </h2>
      <p className="font-medium text-ink-2">
        Второй родитель, бабушка, учитель — до {max} человек. Им придут те же сообщения,
        что и вам: об открытии карточки, звонках и геопозиции.
      </p>

      {recipients.length > 0 ? (
        <ul className="space-y-2.5">
          {recipients.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[1.5px] border-rule p-3.5">
              <span className="min-w-0 break-words">
                <span className="font-bold text-ink">{r.label}</span>
                <span className="block text-sm font-medium text-muted">с {formatAstana(r.createdAt)}</span>
              </span>
              <Button
                type="button"
                variant="dangerOutline"
                disabled={removing}
                onClick={() => startRemove(() => removeRecipient(r.id))}
                aria-label={`Удалить получателя: ${r.label}`}
              >
                Удалить
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm font-medium text-muted">Пока только вы.</p>
      )}

      {recipients.length < max ? (
        <form action={action} className="space-y-3">
          <label className="block">
            <span className="font-bold text-ink">Кого пригласить</span>
            <input
              name="label"
              required
              maxLength={40}
              placeholder="Например, Папа"
              className={`${inputStyles} mt-1.5 min-h-12 px-4`}
            />
          </label>
          {state.error ? <Alert>{state.error}</Alert> : null}
          <Button type="submit" variant="secondary" disabled={pending}>
            {pending ? "Создаём…" : "Получить ссылку-приглашение"}
          </Button>
        </form>
      ) : null}

      {link ? (
        <div className="space-y-2 rounded-2xl bg-paper-2 p-4">
          <p className="font-semibold text-ink">
            Отправьте эту ссылку человеку «{state.label}». Ему нужно открыть её и нажать «Start»:
          </p>
          <p className="break-all font-mono text-sm font-bold text-ink">{link}</p>
          <p className="text-sm font-medium text-muted">
            Ссылка одноразовая, действует до {state.expiresAt ? formatAstana(state.expiresAt) : "—"} (Астана).
            Когда человек подключится, обновите страницу.
          </p>
        </div>
      ) : null}
    </section>
  );
}
