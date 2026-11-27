"use client";

import { useActionState } from "react";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import { deleteAccount, type DeleteAccountState } from "./actions";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(deleteAccount, {});
  return (
    <form action={action} className="max-w-sm space-y-3">
      {state.error ? <Alert>{state.error}</Alert> : null}
      <Field id="confirm-delete" label="Введите слово УДАЛИТЬ">
        <input id="confirm-delete" name="confirm" autoComplete="off" className={inputStyles} />
      </Field>
      <Button type="submit" variant="danger" disabled={pending}>
        {pending ? "Удаляем…" : "Удалить навсегда"}
      </Button>
    </form>
  );
}
