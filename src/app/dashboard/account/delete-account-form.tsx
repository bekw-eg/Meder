"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useActionState } from "react";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import { deleteAccount, type DeleteAccountState } from "./actions";

export function DeleteAccountForm() {
  const t = useOwnerTranslator();
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(deleteAccount, {});
  return (
    <form action={action} className="max-w-sm space-y-4">
      {state.error ? <Alert>{t(state.error)}</Alert> : null}
      <Field id="confirm-delete" label={t("Введите слово УДАЛИТЬ")}>
        <input id="confirm-delete" name="confirm" autoComplete="off" className={inputStyles} />
      </Field>
      <Button type="submit" variant="danger" disabled={pending}>
        {pending ? t("Удаляем…") : t("Удалить навсегда")}
      </Button>
    </form>
  );
}
