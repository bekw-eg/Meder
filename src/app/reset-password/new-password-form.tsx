"use client";

import { useActionState } from "react";
import { PasswordInput } from "@/components/password-input";
import { Alert, Button, Field } from "@/components/ui";
import { updatePassword, type NewPasswordState } from "./actions";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<NewPasswordState, FormData>(updatePassword, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error ? <Alert id="new-password-form-error">{state.error}</Alert> : null}
      <Field id="new-password" label="Новый пароль" error={errors.password}>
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
      <Field id="confirm-password" label="Повторите пароль" error={errors.confirm}>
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
        {pending ? "Сохраняем…" : "Сохранить пароль"}
      </Button>
    </form>
  );
}
