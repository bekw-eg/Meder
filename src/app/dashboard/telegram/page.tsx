import { PageHeader, Stack } from "@/components/layout";
import { getOwnerTranslator } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Alert } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n";
import { botUsername, isTelegramConfigured } from "@/lib/telegram/api";
import { MAX_RECIPIENTS } from "@/lib/telegram/recipients";
import { UndeliveredNotice } from "../undelivered-notice";
import { LinkTelegram, LinkedTelegram, Recipients, TelegramPreferences } from "./telegram-controls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Telegram" };

export default async function TelegramPage() {
  const [{ supabase, user }, t] = await Promise.all([requireUser(), getOwnerTranslator()]);
  const [{ data: profile }, { data: recipients }] = await Promise.all([
    supabase.from("profiles").select("telegram_chat_id, notification_locale, public_scan_sound").eq("id", user.id).maybeSingle(),
    supabase.from("telegram_recipients").select("id, label, created_at, rescue_priority")
      .order("rescue_priority", { ascending: false, nullsFirst: false }).order("created_at").order("id"),
  ]);

  const configured = isTelegramConfigured() && Boolean(botUsername());
  const linked = Boolean(profile?.telegram_chat_id);

  return (
    <Stack className="owner-settings">
      <PageHeader title={t("Уведомления в Telegram")} description={t("Бот сообщает об открытии карточки, звонках и отправленной геопозиции. Доставка зависит от Telegram: если сообщение не дойдёт, здесь появится предупреждение.")} />

      <Suspense fallback={null}>
        <UndeliveredNotice supabase={supabase} showTelegramLink={false} />
      </Suspense>

      {!configured ? (
        <Alert tone="info">{t("Бот ещё не настроен на сервере (нет TELEGRAM_BOT_TOKEN или TELEGRAM_BOT_USERNAME).")}</Alert>
      ) : linked ? (
        <LinkedTelegram />
      ) : (
        <LinkTelegram botUsername={botUsername()!} />
      )}

      {configured ? (
        <TelegramPreferences
          locale={isLocale(profile?.notification_locale) ? profile.notification_locale : DEFAULT_LOCALE}
          sound={profile?.public_scan_sound ?? false}
        />
      ) : null}

      {configured ? (
        <Recipients
          botUsername={botUsername()!}
          max={MAX_RECIPIENTS}
          recipients={(recipients ?? []).map((r) => ({ id: r.id, label: r.label, createdAt: r.created_at }))}
        />
      ) : null}
    </Stack>
  );
}
