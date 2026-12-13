import { PageHeader, Stack } from "@/components/layout";
import type { Metadata } from "next";
import { getOwnerTranslator } from "@/lib/i18n/server";
import { ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { hasNotificationChats } from "@/lib/notify";
import { createCard } from "../actions";
import { CardForm, EMPTY_CARD } from "../card-form";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getOwnerTranslator();
  return { title: t("Новая карточка") };
}

export default async function NewCardPage() {
  const t = await getOwnerTranslator();
  const { user } = await requireUser();
  const telegramLinked = await hasNotificationChats(user.id).catch(() => false);
  // (EMPTY_CARD живёт в клиентском модуле: здесь его нельзя разворачивать, только передать.)

  return (
    <Stack className="editor-page">
      <ButtonLink href="/dashboard" variant="ghost" className="min-h-10 px-4 py-1.5 text-sm">{t("← Мои карточки")}</ButtonLink>
      <PageHeader title={t("Новая карточка")} />
      <CardForm
        action={createCard}
        initial={EMPTY_CARD}
        submitLabel={t("Создать карточку")}
        telegramLinked={telegramLinked}
      />
    </Stack>
  );
}
