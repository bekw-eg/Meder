"use client";

import { Container, Stack } from "@/components/layout";
import { Card } from "@/components/ui/surfaces";
import { useEffect, useSyncExternalStore } from "react";
import { cardErrorTexts } from "@/lib/i18n/card-error";

function noSubscription(): () => void {
  return () => {};
}

/**
 * Карточка не загрузилась (чаще всего недоступна база). Данных карточки нет,
 * поэтому сразу даём позвонить в 103 и 112 крупными ссылками tel: — они
 * работают и без ответа сервера. Язык — из lang корневого макета.
 */
export default function CardError({ error, retry }: { error: unknown; retry: () => void }) {
  // lang корневого макета не меняется, подписываться не на что.
  const lang = useSyncExternalStore(
    noSubscription,
    () => document.documentElement.lang,
    () => null,
  );

  useEffect(() => {
    console.error(error);
  }, [error]);

  const t = cardErrorTexts(lang);

  return (
    <Container as="main" id="main" size="small" className="flex-1 py-6">
      <Stack>
        <Card variant="tinted" role="alert">
          <h1 className="font-display text-2xl text-ink">{t.title}</h1>
          <p className="mt-3 text-lg font-medium text-ink-2">{t.text}</p>
        </Card>

        <section aria-label="103 · 112" className="grid grid-cols-2 gap-3.5">
          <a
            href="tel:103"
            className="flex min-h-24 flex-col items-center justify-center rounded-2xl border-[1.5px] border-line bg-paper p-3 text-center text-ink"
          >
            <span className="font-display text-4xl font-bold">103</span>
            <span className="mt-0.5 text-sm font-semibold">{t.ambulance}</span>
          </a>
          <a
            href="tel:112"
            className="flex min-h-24 flex-col items-center justify-center rounded-2xl border-[1.5px] border-danger/35 bg-danger-soft p-3 text-center text-danger-strong"
          >
            <span className="font-display text-4xl font-bold">112</span>
            <span className="mt-0.5 text-sm font-semibold">{t.unified}</span>
          </a>
        </section>

        <p className="text-base font-semibold text-ink">{t.stay}</p>

        <button
          type="button"
          onClick={() => retry()}
          className="sticker-btn sticker-btn-secondary min-h-12 w-full px-5"
        >
          {t.retry}
        </button>
      </Stack>
    </Container>
  );
}
