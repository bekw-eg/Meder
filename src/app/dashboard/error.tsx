"use client";

import { useEffect } from "react";
import { PageHeader, Stack } from "@/components/layout";
import { Button, ButtonLink } from "@/components/ui";
import { Card } from "@/components/ui/surfaces";
import { useOwnerLocale, useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { pageError } from "@/lib/i18n/page-error";

/** Ошибка раздела: меню кабинета остаётся на месте. */
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  const text = pageError[useOwnerLocale()];
  const t = useOwnerTranslator();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Card role="alert">
      <Stack>
        <PageHeader title={text.title} description={text.text} />
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={() => retry()}>{text.retry}</Button>
          <ButtonLink href="/dashboard" variant="ghost">{t("← Мои карточки")}</ButtonLink>
        </div>
      </Stack>
    </Card>
  );
}
