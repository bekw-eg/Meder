"use client";

import { Illustration } from "@/components/ui/illustrations";
import { Card } from "@/components/ui/surfaces";
import { useOwnerLocale, useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { rescueText } from "@/lib/rescue-text";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/lib/i18n";
import { formatAstana } from "@/lib/time";
import { useRefreshOnReturn } from "../use-refresh-on-return";
import {
  createLinkCode,
  createRecipientInvite,
  promoteRecipient,
  removeRecipient,
  saveTelegramPreferences,
  type InviteState,
  sendTestMessage,
  unlinkTelegram,
  type LinkCodeState,
  type TestState,
} from "./actions";

export function TelegramPreferences({ locale, sound }: { locale: Locale; sound: boolean }) {
  const t = useOwnerTranslator();
  const [language, setLanguage] = useState<string>(locale);
  const [playSound, setPlaySound] = useState(sound);
  const [state, action, pending] = useActionState(saveTelegramPreferences, {});
  return (
    <form action={action} className="sticker-card space-y-4 p-5 sm:p-6">
      <Field id="notification-language" label={t("Язык уведомлений")}>
        <select id="notification-language" name="notificationLocale" value={language}
          onChange={(event) => setLanguage(event.target.value)} className={inputStyles}>
          {LOCALES.map((option) => <option key={option} value={option}>{LOCALE_NAMES[option]}</option>)}
        </select>
      </Field>
      <label className="flex w-fit items-center gap-3 font-semibold">
        <input name="publicScanSound" type="checkbox" checked={playSound}
          onChange={(event) => setPlaySound(event.target.checked)} className="size-5 shrink-0 accent-accent" />
        {t("Обычные открытия со звуком")}
      </label>
      {state.result === "saved" ? <Alert tone="success">{t("Настройки сохранены.")}</Alert> : null}
      {state.result === "failed" ? <Alert>{t("Не удалось сохранить настройки.")}</Alert> : null}
      <Button disabled={pending} type="submit">{t(pending ? "Сохраняем…" : "Сохранить настройки")}</Button>
    </form>
  );
}

export function LinkTelegram({ botUsername }: { botUsername: string }) {
  const t = useOwnerTranslator();
  const [state, setState] = useState<LinkCodeState>({});
  const [pending, startTransition] = useTransition();

  const router = useRouter();
  const [checking, startCheck] = useTransition();
  const [checked, setChecked] = useState(false);

  const link = state.code ? `https://t.me/${botUsername}?start=${state.code}` : null;
  // После «Start» в Telegram человек возвращается сюда: страница сама увидит подключение.
  useRefreshOnReturn(Boolean(link));

  return (
    <Card as="section" variant="feature" className="telegram-connect space-y-4">
      <Illustration kind="send" />
      <h2 className="font-display text-xl text-ink">{t("Подключить")}</h2>
      <p className="text-sm font-medium text-ink-2">{t("Получите одноразовую ссылку, откройте бота @")}{botUsername}{" " + t("и нажмите «Start».")}</p>

      {state.error ? <Alert>{t(state.error)}</Alert> : null}

      {link ? (
        <div className="space-y-3">
          <a href={link} target="_blank" rel="noreferrer" className="sticker-btn sticker-btn-primary">{t("Открыть @")}{botUsername}{" " + t("в Telegram")}</a>
          <p className="text-sm font-medium text-muted">{t("Или отправьте боту сообщение:")}{" "}
            <code className="break-all rounded-xl border border-rule bg-paper-2 px-2 py-0.5 font-mono font-bold text-ink">
              /start {state.code}
            </code>
            <br />{t("Код одноразовый, действует до") + " "}{state.expiresAt ? formatAstana(state.expiresAt) : "—"}{" " + t("(Астана).")}</p>
          <Button type="button" variant="secondary" disabled={checking} onClick={() => {
            setChecked(true);
            startCheck(() => router.refresh());
          }}>{checking ? t("Проверяем…") : t("Проверить подключение")}</Button>
          {checked && !checking ? <p role="status" className="text-sm font-semibold">{t("Подключения пока нет. Откройте бота по ссылке и нажмите «Start».")}</p> : null}
        </div>
      ) : (
        <Button type="button" disabled={pending} onClick={() => startTransition(async () => setState(await createLinkCode()))}>
          {pending ? t("Создаём…") : t("Получить ссылку")}
        </Button>
      )}
    </Card>
  );
}

export function LinkedTelegram() {
  const t = useOwnerTranslator();
  const [test, setTest] = useState<TestState>({});
  const [pending, startTransition] = useTransition();

  return (
    <section className="rounded-2xl border-[1.5px] border-success/35 bg-success-soft space-y-4 p-5 text-ink sm:p-6">
      <h2 className="font-display text-xl text-ink">{t("Telegram подключён")}</h2>
      <p className="font-semibold">{t("Уведомления об открытии ваших карточек приходят в чат с ботом.")}</p>
      {test.result === "sent" ? <Alert tone="success">{t("Тестовое сообщение отправлено — проверьте Telegram.")}</Alert> : null}
      {test.result === "failed" ? (
        <Alert>{t("Не удалось отправить. Возможно, вы заблокировали бота — откройте чат и нажмите «Start».")}</Alert>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="secondary" disabled={pending} onClick={() => startTransition(async () => setTest(await sendTestMessage()))}>{t("Отправить тестовое сообщение")}</Button>
        <Button type="button" variant="dangerOutline" disabled={pending} onClick={() => startTransition(() => unlinkTelegram())}>{t("Отключить Telegram")}</Button>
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
  const t = useOwnerTranslator();
  const [state, action, pending] = useActionState<InviteState, FormData>(createRecipientInvite, {});
  const [removing, startRemove] = useTransition();
  const rescue = rescueText(useOwnerLocale());
  const [orderError, setOrderError] = useState(false);
  useRefreshOnReturn(Boolean(state.code));
  const link = state.code ? `https://t.me/${botUsername}?start=${state.code}` : null;

  return (
    <section aria-labelledby="recipients-title" className="sticker-card space-y-4 p-5 sm:p-6">
      <h2 id="recipients-title" className="font-display text-xl text-ink">{t("Дополнительные получатели")}</h2>
      <p className="text-sm font-medium text-muted">{t("Второй родитель, бабушка или учитель — до") + " "}{max}{" " + t("человек.")}</p>
      <p className="text-sm text-muted">{t("Получатели видят уведомления. Чтобы открыть близкому карточку или разрешить правки, пригласите его в Meder Family на странице карточек.")}</p>

      <p className="text-sm text-muted">{rescue("ordering")}</p>
      {orderError && <Alert>{rescue("unavailable")}</Alert>}
      {recipients.length > 0 ? (
        <ul className="space-y-2.5">
          {recipients.map((r, index) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[1.5px] border-rule p-3.5">
              <span className="min-w-0 break-words">
                <span className="font-bold text-ink">{index + 1}. {r.label}</span>
                <span className="block text-sm font-medium text-muted">{t("с") + " "}{formatAstana(r.createdAt)}</span>
              </span>
              {index > 0 && <Button type="button" variant="secondary" disabled={removing}
                aria-label={`${rescue("promote")} · ${r.label}`}
                onClick={() => startRemove(async () => setOrderError(!await promoteRecipient(r.id)))}>
                {rescue("promote")}
              </Button>}
              <Button
                type="button"
                variant="dangerOutline"
                disabled={removing}
                onClick={() => startRemove(() => removeRecipient(r.id))}
                aria-label={t("Удалить получателя: {0}", r.label)}
              >{t("Удалить")}</Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm font-medium text-muted">{t("Пока только вы.")}</p>
      )}

      {recipients.length < max ? (
        <form action={action} className="space-y-3">
          <label className="block">
            <span className="font-bold text-ink">{t("Кого пригласить")}</span>
            <input
              name="label"
              required
              maxLength={40}
              placeholder={t("Например, Папа")}
              className={`${inputStyles} mt-1.5 min-h-12 px-4`}
            />
          </label>
          {state.error ? <Alert>{t(state.error)}</Alert> : null}
          <Button type="submit" variant="secondary" disabled={pending}>
            {pending ? t("Создаём…") : t("Получить ссылку-приглашение")}
          </Button>
        </form>
      ) : null}

      {link ? (
        <div className="space-y-2 rounded-2xl bg-paper-2 p-4">
          <p className="font-semibold text-ink">{t("Отправьте эту ссылку человеку «")}{state.label}{t("». Ему нужно открыть её и нажать «Start»:")}</p>
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="block break-all font-mono text-sm font-bold text-ink underline underline-offset-4"
          >
            {link}
          </a>
          <p className="text-sm font-medium text-muted">{t("Ссылка одноразовая, действует до") + " "}{state.expiresAt ? formatAstana(state.expiresAt) : "—"}{" " + t("(Астана). Когда человек подключится, вернитесь на эту страницу: он появится в списке.")}</p>
        </div>
      ) : null}
    </section>
  );
}
