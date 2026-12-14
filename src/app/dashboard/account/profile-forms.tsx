"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { PasswordInput } from "@/components/password-input";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { changeAccountEmail, changeAccountPassword, updateProfileName } from "./profile-actions";

export function NameForm({ name }: { name: string }) {
  const t = useOwnerTranslator();
  const id = useId();
  const [state, action, pending] = useActionState(updateProfileName, {});

  return (
    <form action={action} className="space-y-3">
      <Field id={id} label={t("Имя")} hint={t("Необязательно. Видите только вы.")}>
        <input id={id} name="displayName" autoComplete="name" defaultValue={name} maxLength={80} className={inputStyles} />
      </Field>
      {state.error ? <Alert>{t(state.error)}</Alert> : null}
      {state.message ? <Alert tone="success">{t(state.message)}</Alert> : null}
      <Button type="submit" variant="secondary" disabled={pending}>
        {t(pending ? "Сохраняем…" : "Сохранить имя")}
      </Button>
    </form>
  );
}

export function EmailForm() {
  const t = useOwnerTranslator();
  const id = useId();
  const [state, action, pending] = useActionState(changeAccountEmail, {});

  return (
    <form action={action} className="space-y-3">
      <Field id={id} label={t("Новый email")} hint={t("Откройте ссылки из писем в этом браузере. До подтверждения входите по текущему адресу.")}>
        <input id={id} name="email" type="email" autoComplete="off" maxLength={254} required className={inputStyles} />
      </Field>
      {state.error ? <Alert>{t(state.error)}</Alert> : null}
      {state.message ? <Alert tone="success">{t(state.message)}</Alert> : null}
      <Button type="submit" disabled={pending}>{t(pending ? "Отправляем…" : "Подтвердить новый email")}</Button>
    </form>
  );
}

export function PasswordForm() {
  const t = useOwnerTranslator();
  const id = useId();
  const [state, action, pending] = useActionState(changeAccountPassword, {});

  return (
    <form action={action} className="space-y-3">
      <Field id={`${id}-current`} label={t("Текущий пароль")}>
        <PasswordInput id={`${id}-current`} name="currentPassword" autoComplete="current-password" required maxLength={72} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={`${id}-new`} label={t("Новый пароль")}>
          <PasswordInput id={`${id}-new`} name="password" autoComplete="new-password" required minLength={8} maxLength={72} aria-describedby={`${id}-length`} />
        </Field>
        <Field id={`${id}-confirm`} label={t("Повторите пароль")}>
          <PasswordInput id={`${id}-confirm`} name="confirm" autoComplete="new-password" required minLength={8} maxLength={72} />
        </Field>
      </div>
      <p id={`${id}-length`} className="text-sm text-muted">{t("Минимум 8 символов.")}</p>
      {state.error ? <Alert>{t(state.error)}</Alert> : null}
      {state.message ? <Alert tone="success">{t(state.message)}</Alert> : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Button type="submit" disabled={pending}>{t(pending ? "Сохраняем…" : "Сохранить пароль")}</Button>
        <Link href="/login/forgot" className="inline-flex min-h-11 items-center text-sm font-bold text-accent-deep underline underline-offset-4">
          {t("Забыли пароль?")}
        </Link>
      </div>
    </form>
  );
}
