"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Container, PageHeader, Stack } from "@/components/layout";
import { Button, ButtonLink } from "@/components/ui";
import { Card } from "@/components/ui/surfaces";
import { Illustration } from "@/components/ui/illustrations";
import { pageError } from "@/lib/i18n/page-error";
import { isLocale } from "@/lib/i18n";

const subscribe = () => () => {};

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const lang = useSyncExternalStore(subscribe, () => document.documentElement.lang, () => "ru");
  const t = pageError[isLocale(lang) ? lang : "ru"];

  return (
    <Container as="main" id="main" size="small" className="status-screen">
      <Card role="alert">
        <Stack>
          <Illustration kind="scan" />
          <PageHeader title={t.title} description={t.text} />
          <div className="status-actions">
            <Button type="button" onClick={() => retry()}>{t.retry}</Button>
            <ButtonLink href="/" variant="ghost">{t.home}</ButtonLink>
          </div>
        </Stack>
      </Card>
    </Container>
  );
}
