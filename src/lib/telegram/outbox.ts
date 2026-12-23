import "server-only";

import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID } from "node:crypto";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isTelegramConfigured, sendLocation, sendMessageResult } from "./api";

export type TelegramDelivery = {
  text: string;
  silent?: boolean;
  /** Картинка над текстом (сообщения о браслете). */
  image?: string;
  location?: { lat: number; lng: number; accuracyM: number | null };
};

/**
 * Ключи шифрования очереди, первый — текущий. TELEGRAM_OUTBOX_KEY отделяет
 * очередь от ключа Supabase: ротация SUPABASE_SERVICE_ROLE_KEY больше не
 * делает задания нечитаемыми. При смене TELEGRAM_OUTBOX_KEY старое значение
 * кладут в TELEGRAM_OUTBOX_KEY_PREVIOUS хотя бы на 30 минут (срок жизни
 * задания). SUPABASE_SERVICE_ROLE_KEY остаётся последним вариантом для
 * заданий, созданных до появления отдельного ключа.
 */
export function outboxKeys(): Buffer[] {
  const secrets = [
    process.env.TELEGRAM_OUTBOX_KEY,
    process.env.TELEGRAM_OUTBOX_KEY_PREVIOUS,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  ].filter((value, index, all): value is string => Boolean(value) && all.indexOf(value) === index);
  if (secrets.length === 0) throw new Error("Telegram outbox has no server key");
  return secrets.map((secret) => createHmac("sha256", secret).update("meder:telegram-outbox:v1").digest());
}

/** Шифрует задание; id задания — дополнительные данные GCM. */
export function seal(payload: TelegramDelivery, id: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", outboxKeys()[0], iv);
  cipher.setAAD(Buffer.from(id));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

/** null — ни один ключ не подошёл: задание повторять бессмысленно. */
export function unseal(envelope: string, id: string): TelegramDelivery | null {
  const bytes = Buffer.from(envelope, "base64url");
  for (const key of outboxKeys()) {
    try {
      const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
      decipher.setAAD(Buffer.from(id));
      decipher.setAuthTag(bytes.subarray(12, 28));
      const content = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
      return JSON.parse(content.toString("utf8")) as TelegramDelivery;
    } catch {
      // Следующий ключ: тег GCM не совпал.
    }
  }
  return null;
}

export function buildTelegramBatch(cardId: string, chats: number[], payload: TelegramDelivery) {
  const batchId = randomUUID();
  const jobs = chats.map((chatId) => {
    const id = randomUUID();
    return { id, batch_id: batchId, card_id: cardId, chat_id: chatId, envelope: seal(payload, id) };
  });
  return { batchId, jobs };
}

/** Запись сначала фиксируется в БД, затем можно поставить отправку через after(). */
export async function enqueueTelegram(cardId: string, chats: number[], payload: TelegramDelivery): Promise<string> {
  const { batchId, jobs } = buildTelegramBatch(cardId, chats, payload);
  const { error } = await createAdminClient().from("telegram_outbox").insert(jobs);
  if (error) throw new Error("Telegram outbox insert failed", { cause: error });
  return batchId;
}

export async function scheduleTelegram(cardId: string, chats: number[], payload: TelegramDelivery): Promise<void> {
  const batch = await enqueueTelegram(cardId, chats, payload);
  after(async () => {
    try {
      await deliverQueuedTelegram(batch);
    } catch {
      console.error("[telegram-outbox] dispatch failed");
    }
  });
}

/**
 * Удаляет отправленное задание. При сбое пробует ещё раз: неудалённое задание
 * ушло бы получателю повторно.
 */
export async function acknowledge(table: "telegram_outbox" | "team_outbox", job: { id: string; attempts: number }): Promise<void> {
  const admin = createAdminClient();
  for (let attempt = 0; attempt < 2; attempt++) {
    const { error } = await admin.from(table).delete().eq("id", job.id).eq("attempts", job.attempts);
    if (!error) return;
  }
  console.error(`[${table}] acknowledgement failed`);
}

/** Telegram ответил 429: откладывает все задания этого чата в обеих очередях. */
export async function deferChat(chatId: number, seconds: number): Promise<void> {
  const { error } = await createAdminClient().rpc("defer_telegram_chat", { p_chat_id: chatId, p_seconds: seconds });
  // Не страшно: сработает обычная пауза между попытками.
  if (error) console.error("[telegram-outbox] could not defer chat");
}

/** Захватывает ограниченную порцию, не удерживая блокировки БД во время HTTP. */
export async function deliverQueuedTelegram(batch?: string): Promise<{ attempted: number; delivered: number }> {
  if (!isTelegramConfigured()) return { attempted: 0, delivered: 0 };
  const admin = createAdminClient();
  const { data: jobs, error } = await admin.rpc("claim_telegram_outbox", { p_batch_id: batch });
  if (error) throw new Error("Telegram outbox claim failed", { cause: error });

  const results = await Promise.allSettled(jobs.map(async (job) => {
    const payload = unseal(job.envelope, job.id);
    if (!payload) {
      // Ключ шифрования сменили без TELEGRAM_OUTBOX_KEY_PREVIOUS: не крутим
      // задание до истечения, а сразу записываем в недоставленные.
      console.error("[telegram-outbox] job could not be decrypted");
      await admin.rpc("fail_telegram_job", { p_job_id: job.id, p_reason: "undecryptable" });
      return false;
    }
    const sent = await sendMessageResult(job.chat_id, payload.text, { silent: payload.silent, image: payload.image });
    if (sent === "blocked") {
      // Бот заблокирован или чат удалён: отвязываем чат. Без чатов экстренный
      // доступ без кода отключается, а владелец видит причину в кабинете.
      console.error("[telegram-outbox] chat is unreachable, unlinking");
      const { error: dropError } = await admin.rpc("drop_blocked_telegram_chat", { p_chat_id: job.chat_id });
      if (dropError) console.error("[telegram-outbox] unlink failed");
      return false;
    }
    if (typeof sent === "object") await deferChat(job.chat_id, sent.retryAfter);
    if (sent !== "sent") return false;

    // После отправки текста в нём уже есть ссылка на координаты. Отдельный пин
    // карты не должен становиться причиной повторной отправки того же текста.
    await acknowledge("telegram_outbox", job);
    if (payload.location) {
      const { lat, lng, accuracyM } = payload.location;
      await sendLocation(job.chat_id, lat, lng, accuracyM);
    }
    return true;
  }));
  const delivered = results.filter((result) => result.status === "fulfilled" && result.value).length;
  if (delivered < results.length) {
    console.warn("[telegram-outbox] deliveries left for retry", results.length - delivered);
  }
  return { attempted: jobs.length, delivered };
}

export interface OutboxHealth {
  pending: number;
  oldestPendingS: number;
  /** Просроченные и нерасшифрованные задания за час (без заблокированных чатов). */
  failuresLastHour: number;
}

/** Состояние очереди для планировщика и мониторинга. */
export async function outboxHealth(): Promise<OutboxHealth> {
  const { data, error } = await createAdminClient().rpc("telegram_outbox_health").single();
  if (error) throw new Error("Telegram outbox health failed", { cause: error });
  return {
    pending: data.pending,
    oldestPendingS: data.oldest_pending_s,
    failuresLastHour: data.failures_last_hour,
  };
}

/** Очередь стоит дольше 15 минут или за час есть недоставленные по нашей вине. */
export function isOutboxHealthy(health: OutboxHealth): boolean {
  return health.oldestPendingS <= 15 * 60 && health.failuresLastHour === 0;
}
