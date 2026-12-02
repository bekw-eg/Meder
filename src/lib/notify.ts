import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { isTelegramConfigured, sendLocation, sendMessage } from "@/lib/telegram/api";
import type { ScanAccessLevel } from "@/lib/card-view";
import { uniqueChats } from "@/lib/telegram/recipients";
import { callMessage, locationMessage, scanMessage, seizureMessage, type CallTarget } from "@/lib/telegram/messages";
import type { SeizureEvent } from "@/lib/seizure";

/**
 * Уведомления владельцу и приглашённым получателям. Все функции глотают ошибки: сбой Telegram или БД
 * не должен мешать человеку рядом увидеть карточку.
 */

/** Чат владельца и чаты приглашённых получателей, без повторов. */
export async function recipientChats(ownerId: string): Promise<number[]> {
  const admin = createAdminClient();
  const [profile, recipients] = await Promise.all([
    admin.from("profiles").select("telegram_chat_id").eq("id", ownerId).maybeSingle(),
    admin.from("telegram_recipients").select("chat_id").eq("owner_id", ownerId),
  ]);
  if (profile.error) throw profile.error;
  if (recipients.error) throw recipients.error;
  return uniqueChats([profile.data?.telegram_chat_id ?? null, ...(recipients.data ?? []).map((r) => r.chat_id)]);
}

/** Отправка всем чатам параллельно; true, если дошло хотя бы до одного. */
export async function sendToAll(chats: number[], send: (chatId: number) => Promise<boolean>): Promise<boolean> {
  const results = await Promise.allSettled(chats.map(send));
  return results.some((r) => r.status === "fulfilled" && r.value);
}

/**
 * Открытие карточки. Обычные открытия — не чаще раза в 60 секунд на карточку.
 * Экстренный доступ и вход по ПИН уходят всегда (повторы отсекает журнал).
 */
export async function notifyScan(params: {
  cardId: string;
  ownerId: string;
  personName: string;
  level: ScanAccessLevel;
  /** Режим «Пропал»: обычное открытие тоже срочное. */
  missing?: boolean;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const chats = await recipientChats(params.ownerId);
    if (chats.length === 0) return;

    const isMissing = Boolean(params.missing);

    if (params.level === "public" && !isMissing) {
      const admin = createAdminClient();
      const { data: claimed, error } = await admin.rpc("claim_scan_notification", {
        p_card_id: params.cardId,
        p_seconds: 60,
      });
      if (error) throw error;
      if (!claimed) return; // антидребезг
    }

    // Обычное открытие — тихо; режим «Пропал», медик и экстренный доступ — со звуком.
    const text = scanMessage(params.personName, new Date(), params.level, isMissing);
    const silent = params.level === "public" && !isMissing;
    await sendToAll(chats, (chatId) => sendMessage(chatId, text, { silent }));
  } catch (err) {
    console.error("[notify] scan notification failed", err instanceof Error ? err.message : err);
  }
}

/** Сканирующий нажал «Позвонить» или 103/112 — срочно, со звуком. */
export async function notifyCall(params: {
  ownerId: string;
  personName: string;
  target: CallTarget;
  contactName: string | null;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const text = callMessage(params.personName, new Date(), params.target, params.contactName);
    await sendToAll(await recipientChats(params.ownerId), (chatId) => sendMessage(chatId, text));
  } catch (err) {
    console.error("[notify] call notification failed", err instanceof Error ? err.message : err);
  }
}

/** Таймер приступа на карточке: начало, превышение порога, конец. Всё со звуком. */
export async function notifySeizure(params: {
  ownerId: string;
  personName: string;
  event: SeizureEvent;
  minutes: number;
  durationS?: number | null;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const text = seizureMessage(params.personName, new Date(), params.event, {
      minutes: params.minutes,
      durationS: params.durationS,
    });
    await sendToAll(await recipientChats(params.ownerId), (chatId) => sendMessage(chatId, text));
  } catch (err) {
    console.error("[notify] seizure notification failed", err instanceof Error ? err.message : err);
  }
}

export type LocationDelivery = "delivered" | "not_linked" | "failed";

/** Геопозиция, которую сканирующий сам отправил кнопкой. */
export async function notifyLocation(params: {
  ownerId: string;
  personName: string;
  lat: number;
  lng: number;
  accuracyM: number | null;
}): Promise<LocationDelivery> {
  try {
    if (!isTelegramConfigured()) return "failed";
    const chats = await recipientChats(params.ownerId);
    if (chats.length === 0) return "not_linked";
    const text = locationMessage(params.personName, new Date(), params.lat, params.lng, params.accuracyM);
    const ok = await sendToAll(chats, async (chatId) => {
      const sent = await sendMessage(chatId, text);
      if (sent) await sendLocation(chatId, params.lat, params.lng, params.accuracyM);
      return sent;
    });
    return ok ? "delivered" : "failed";
  } catch (err) {
    console.error("[notify] location notification failed", err instanceof Error ? err.message : err);
    return "failed";
  }
}
