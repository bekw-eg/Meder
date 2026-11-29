"use client";

import { useActionState } from "react";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import { requestPasswordReset, type AuthState } from "../actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, {});
  const hasError = Boolean(state.error);

  if (state.message) {
    return <Alert tone="success">{state.message} Проверьте и папку «Спам».</Alert>;
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error ? <Alert id="forgot-error">{state.error}</Alert> : null}
      <Field id="forgot-email" label="Email">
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
        {pending ? "Отправляем…" : "Прислать ссылку"}
      </Button>
    </form>
  );
}
