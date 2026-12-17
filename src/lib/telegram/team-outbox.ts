import "server-only";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isTelegramConfigured, sendMessageResult } from "./api";
import { seal, unseal } from "./outbox";

/**
 * Очередь сообщений команде Meder (таблица team_outbox). Задание сохраняется
 * до отправки: если Telegram недоступен, его повторит планировщик
 * (/api/internal/telegram-outbox раз в 5 минут) в течение суток.
 */

export async function enqueueTeamMessage(cardId: string, chatId: number, text: string): Promise<string> {
  const id = randomUUID();
  const { error } = await createAdminClient()
    .from("team_outbox")
    .insert({ id, card_id: cardId, chat_id: chatId, envelope: seal({ text }, id) });
  if (error) throw new Error("Team outbox insert failed", { cause: error });
  return id;
}

/** Сохраняет сообщение и пробует отправить его сразу после ответа. */
export async function scheduleTeamMessage(cardId: string, chatId: number, text: string): Promise<void> {
  const id = await enqueueTeamMessage(cardId, chatId, text);
  after(async () => {
    try {
      await deliverTeamOutbox(id);
    } catch {
      console.error("[team-outbox] dispatch failed");
    }
  });
}

/** Отправка готовых заданий; без id — все, чей срок повтора наступил. */
export async function deliverTeamOutbox(id?: string): Promise<{ attempted: number; delivered: number }> {
  if (!isTelegramConfigured()) return { attempted: 0, delivered: 0 };
  const admin = createAdminClient();
  const { data: jobs, error } = await admin.rpc("claim_team_outbox", { p_id: id });
  if (error) throw new Error("Team outbox claim failed", { cause: error });

  const results = await Promise.allSettled(jobs.map(async (job) => {
    const payload = unseal(job.envelope, job.id);
    // Не расшифровать (сменили ключ) или бот удалён из чата команды —
    // повторять бессмысленно: удаляем и пишем в лог.
    const sent = payload ? await sendMessageResult(job.chat_id, payload.text) : "blocked";
    if (sent === "failed") return false;
    if (sent === "blocked") console.error("[team-outbox] team chat unreachable or job unreadable, dropping");
    const { error: deleteError } = await admin.from("team_outbox").delete().eq("id", job.id).eq("attempts", job.attempts);
    if (deleteError) console.error("[team-outbox] acknowledgement failed");
    return sent === "sent";
  }));
  const delivered = results.filter((result) => result.status === "fulfilled" && result.value).length;
  if (delivered < results.length) console.warn("[team-outbox] deliveries left for retry or dropped", results.length - delivered);
  return { attempted: jobs.length, delivered };
}
