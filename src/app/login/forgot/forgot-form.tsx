"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useActionState } from "react";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import { requestPasswordReset, type AuthState } from "../actions";

export function ForgotForm() {
  const t = useOwnerTranslator();
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, {});
  const hasError = Boolean(state.error);

  if (state.message) {
    return <Alert tone="success">{t(state.message)}{" " + t("Проверьте и папку «Спам».")}</Alert>;
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error ? <Alert id="forgot-error">{t(state.error)}</Alert> : null}
      <Field id="forgot-email" label={t("Email")}>
        <input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? "forgot-error" : undefined}
          className={inputStyles}
        />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t("Отправляем…") : t("Прислать ссылку")}
      </Button>
    </form>
  );
}
