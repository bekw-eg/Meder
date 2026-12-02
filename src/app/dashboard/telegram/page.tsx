import type { Metadata } from "next";
import { Alert } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { botUsername, isTelegramConfigured } from "@/lib/telegram/api";
import { MAX_RECIPIENTS } from "@/lib/telegram/recipients";
import { LinkTelegram, LinkedTelegram, Recipients } from "./telegram-controls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Telegram" };

export default async function TelegramPage() {
  const { supabase, user } = await requireUser();
  const [{ data: profile }, { data: recipients }] = await Promise.all([
    supabase.from("profiles").select("telegram_chat_id").eq("id", user.id).maybeSingle(),
    supabase.from("telegram_recipients").select("id, label, created_at").order("created_at"),
  ]);

  const configured = isTelegramConfigured() && Boolean(botUsername());
  const linked = Boolean(profile?.telegram_chat_id);

  return (
    <div className="max-w-2xl space-y-7">
      <div>
        <h1 className="font-display text-2xl text-ink sm:text-3xl">Уведомления в Telegram</h1>
        <p className="mt-1.5 text-sm font-medium text-muted sm:text-base">
          Бот мгновенно сообщает об открытии карточки, звонках и отправленной геопозиции.
        </p>
      </div>

      {!configured ? (
        <Alert tone="info">
          Бот ещё не настроен на сервере (нет TELEGRAM_BOT_TOKEN или TELEGRAM_BOT_USERNAME).
        </Alert>
      ) : linked ? (
        <LinkedTelegram />
      ) : (
        <LinkTelegram botUsername={botUsername()!} />
      )}

      {configured ? (
        <Recipients
          botUsername={botUsername()!}
          max={MAX_RECIPIENTS}
          recipients={(recipients ?? []).map((r) => ({ id: r.id, label: r.label, createdAt: r.created_at }))}
        />
      ) : null}
    </div>
  );
}
