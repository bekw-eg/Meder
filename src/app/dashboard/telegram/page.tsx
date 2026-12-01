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
        <p className="mt-2 text-base font-medium text-muted">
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

      {configured ? (
        <Recipients
          botUsername={botUsername()!}
          max={MAX_RECIPIENTS}
          recipients={(recipients ?? []).map((r) => ({ id: r.id, label: r.label, createdAt: r.created_at }))}
        />
      ) : null}

      <section className="rounded-2xl border-[1.5px] border-rule bg-paper-2 p-5 text-sm font-medium text-ink-2">
        <h2 className="font-display text-base text-ink">Как это устроено</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          <li>Мы храним только номера чатов с ботом и имена получателей, которые вы указали.</li>
          <li>Об одном и том же открытии карточки сообщаем не чаще раза в минуту.</li>
          <li>Если Telegram недоступен, карточка всё равно открывается — просто без уведомления.</li>
          <li>Отключить: кнопка выше или команда /stop в чате с ботом. Получатель тоже может отписаться сам через /stop.</li>
        </ul>
      </section>
    </div>
  );
}
