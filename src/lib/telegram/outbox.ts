import "server-only";

import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID } from "node:crypto";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isTelegramConfigured, sendLocation, sendMessage } from "./api";

export type TelegramDelivery = {
  text: string;
  silent?: boolean;
  location?: { lat: number; lng: number; accuracyM: number | null };
};

function encryptionKey(): Buffer {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Telegram outbox has no server key");
  return createHmac("sha256", secret).update("meder:telegram-outbox:v1").digest();
}

function seal(payload: TelegramDelivery, id: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from(id));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

function unseal(envelope: string, id: string): TelegramDelivery {
  const bytes = Buffer.from(envelope, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(id));
  decipher.setAuthTag(bytes.subarray(12, 28));
  const content = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
  return JSON.parse(content.toString("utf8")) as TelegramDelivery;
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

/** Захватывает ограниченную порцию, не удерживая блокировки БД во время HTTP. */
export async function deliverQueuedTelegram(batch?: string): Promise<{ attempted: number; delivered: number }> {
  if (!isTelegramConfigured()) return { attempted: 0, delivered: 0 };
  const admin = createAdminClient();
  const { data: jobs, error } = await admin.rpc("claim_telegram_outbox", { p_batch_id: batch });
  if (error) throw new Error("Telegram outbox claim failed", { cause: error });

  const results = await Promise.allSettled(jobs.map(async (job) => {
    const payload = unseal(job.envelope, job.id);
    const sent = await sendMessage(job.chat_id, payload.text, { silent: payload.silent });
    if (!sent) return false;

    // После отправки текста в нём уже есть ссылка на координаты. Отдельный пин
    // карты не должен становиться причиной повторной отправки того же текста.
    const { error: deleteError } = await admin.from("telegram_outbox").delete()
      .eq("id", job.id).eq("attempts", job.attempts);
    if (deleteError) console.error("[telegram-outbox] acknowledgement failed");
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
