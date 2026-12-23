"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Alert, Button } from "@/components/ui";
import { useOwnerTranslator } from "@/lib/i18n/owner-locale";

/** Часть страницы не загрузилась. Не показываем вместо неё «пусто»: это разные вещи. */
export function LoadError({ children }: { children: string }) {
  const t = useOwnerTranslator();
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  return (
    <Alert>
      <p>{children}</p>
      <Button type="button" variant="secondary" className="mt-3" disabled={busy}
        onClick={() => startTransition(() => router.refresh())}>
        {busy ? t("Проверяем…") : t("Попробовать ещё раз")}
      </Button>
    </Alert>
  );
}
