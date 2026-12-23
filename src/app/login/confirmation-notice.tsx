"use client";

import { useActionState, useEffect, useState } from "react";
import { Alert, Button } from "@/components/ui";
import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { resendConfirmation, type AuthState } from "./actions";

export function ConfirmationNotice({ initial }: { initial: AuthState }) {
  const t = useOwnerTranslator();
  const [state, action, pending] = useActionState(resendConfirmation, initial);
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil(((initial.retryAt ?? 0) - Date.now()) / 1000)));

  useEffect(() => {
    function update() {
      setSeconds(Math.max(0, Math.ceil(((state.retryAt ?? 0) - Date.now()) / 1000)));
    }
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [state.retryAt]);

  return (
    <div className="space-y-4">
      {state.error || state.message ? <>
        <Alert tone={state.error ? "error" : "success"}>{t(state.error ?? state.message ?? "")}</Alert>
        <p className="break-words text-sm text-muted">{state.email}</p>
        <p className="text-sm text-muted">{t("Проверьте и папку «Спам».")}</p>
      </> : null}
      <form action={action}>
        <input type="hidden" name="email" value={initial.email ?? ""} />
        <Button type="submit" variant="secondary" className="w-full" disabled={pending || seconds > 0}>
          {pending ? t("Отправляем…") : seconds > 0 ? t("Отправить снова через {0} с", seconds) : t("Отправить письмо ещё раз")}
        </Button>
      </form>
    </div>
  );
}
