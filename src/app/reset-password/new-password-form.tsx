"use client";

import { useActionState } from "react";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import { updatePassword, type NewPasswordState } from "./actions";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<NewPasswordState, FormData>(updatePassword, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error ? <Alert>{state.error}</Alert> : null}
      <Field id="new-password" label="Новый пароль" error={errors.password}>
        <input
          id="new-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "new-password-error" : undefined}
          className={inputStyles}
        />
      </Field>
      <Field id="confirm-password" label="Повторите пароль" error={errors.confirm}>
        <input
          id="confirm-password"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={errors.confirm ? true : undefined}
          aria-describedby={errors.confirm ? "confirm-password-error" : undefined}
          className={inputStyles}
        />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Сохраняем…" : "Сохранить пароль"}
      </Button>
    </form>
  );
}
