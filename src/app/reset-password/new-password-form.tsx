"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useActionState } from "react";
import { PasswordInput } from "@/components/password-input";
import { Alert, Button, Field } from "@/components/ui";
import { updatePassword, type NewPasswordState } from "./actions";

export function NewPasswordForm() {
  const t = useOwnerTranslator();
  const [state, action, pending] = useActionState<NewPasswordState, FormData>(updatePassword, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error ? <Alert id="new-password-form-error">{t(state.error)}</Alert> : null}
      <Field id="new-password" label={t("Новый пароль")} error={errors.password && t(errors.password)}>
        <PasswordInput
          id="new-password"
          name="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "new-password-error" : undefined}
        />
      </Field>
      <Field id="confirm-password" label={t("Повторите пароль")} error={errors.confirm && t(errors.confirm)}>
        <PasswordInput
          id="confirm-password"
          name="confirm"
          autoComplete="new-password"
          required
          aria-invalid={errors.confirm ? true : undefined}
          aria-describedby={errors.confirm ? "confirm-password-error" : undefined}
        />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t("Сохраняем…") : t("Сохранить пароль")}
      </Button>
    </form>
  );
}
