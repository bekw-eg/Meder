import type { Metadata } from "next";
import { Alert } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { botUsername, isTelegramConfigured } from "@/lib/telegram/api";
import { LinkTelegram, LinkedTelegram } from "./telegram-controls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Telegram" };

export default async function TelegramPage() {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("telegram_chat_id").eq("id", user.id).maybeSingle();

  const configured = isTelegramConfigured() && Boolean(botUsername());
  const linked = Boolean(profile?.telegram_chat_id);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Уведомления в Telegram</h1>
        <p className="mt-2 text-muted">
          Когда кто-то откроет вашу карточку, бот пришлёт сообщение с временем. Если
          человек рядом сам нажмёт «Отправить местоположение», придёт и точка на карте.
          Постоянного отслеживания нет.
        </p>
      </div>

      {!configured ? (
        <Alert tone="info">
          Бот ещё не настроен на этом сервере (нет TELEGRAM_BOT_TOKEN или
          TELEGRAM_BOT_USERNAME). Уведомления сейчас не отправляются.
        </Alert>
      ) : linked ? (
        <LinkedTelegram />
      ) : (
        <LinkTelegram botUsername={botUsername()!} />
      )}

      <section className="rounded-2xl bg-surface p-4 text-sm text-muted">
        <h2 className="font-bold text-ink">Как это устроено</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Мы храним только номер вашего чата с ботом.</li>
          <li>Об одном и том же открытии карточки сообщаем не чаще раза в минуту.</li>
          <li>Если Telegram недоступен, карточка всё равно открывается — просто без уведомления.</li>
          <li>Отключить: кнопка ниже или команда /stop в чате с ботом.</li>
        </ul>
      </section>
    </div>
  );
}
